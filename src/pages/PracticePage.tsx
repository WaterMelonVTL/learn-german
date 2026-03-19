import { useCallback, useEffect, useMemo, useState } from "react";
import DOMPurify from "dompurify";
import { marked } from "marked";
import api from "../api";
import AnswerActions from "../components/practice/AnswerActions";
import PracticeHeader from "../components/practice/PracticeHeader";
import SentenceChatPanel from "../components/practice/SentenceChatPanel";
import SentenceSection from "../components/practice/SentenceSection";
import WordCard from "../components/practice/WordCard";
import { useChatLayout } from "../components/ChatLayoutContext";

type Direction = "de->fr" | "fr->de";

type Word = {
	id: number;
	german: string;
	french: string;
	category?: string | null;
	gender?: string | null;
	tags?: string | null;
	metadata?: string | null;
};

type WordStats = {
	attempts: number;
	correct: number;
	accuracy: number;
	lastAttemptAt: number | null;
	memoryScore: number;
	deToFrAttempts: number;
	deToFrCorrect: number;
	deToFrMemoryScore: number;
	frToDeAttempts: number;
	frToDeCorrect: number;
	frToDeMemoryScore: number;
};

type AttemptResponse = {
	ok: boolean;
	direction: Direction;
	nextMemoryScore: number;
	hintMalus?: number;
	wordStats?: {
		deToFrAttempts: number;
		deToFrCorrect: number;
		deToFrMemoryScore: number;
		frToDeAttempts: number;
		frToDeCorrect: number;
		frToDeMemoryScore: number;
	};
};

type AiSentenceResult = {
	sentence: string;
	translation: string[];
	words: Record<string, string>;
};

type AiUseInSentenceResponse = {
	ok: true;
	person: string;
	tense: string;
	form: string;
	result: AiSentenceResult;
};

type AiExplainResponse = {
	ok: true;
	explanation: string;
};

type AiChatMessage = {
	role: "user" | "assistant";
	content: string;
};

type AiExplainFollowupResponse = {
	ok: true;
	answer: string;
};

const getHintMalus = (hint1Used: boolean, hint2Used: boolean) => {
	if (hint2Used) {
		return 50;
	}
	if (hint1Used) {
		return 25;
	}
	return 0;
};

const getNextMemoryScore = (
	currentScore: number,
	isCorrect: boolean,
	hint1Used: boolean,
	hint2Used: boolean,
	typoUsed = false
) => {
	const hintMalus = getHintMalus(hint1Used, hint2Used || typoUsed);
	if (currentScore <= 10) {
		if (!isCorrect) {
			return 50;
		}
		return hintMalus > 0 ? hintMalus : 0;
	}
	const transformed = isCorrect ? Math.floor(currentScore / 2) : currentScore * 2;
	return hintMalus > 0 ? transformed + hintMalus : transformed;
};

const capitalizeFirstLetter = (value: string | null | undefined) => {
	if (!value) {
		return "";
	}
	const trimmed = value.trim();
	if (!trimmed) {
		return "";
	}
	return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
};

const computeDirectionAccuracy = (attempts: number, correct: number) => {
	return attempts > 0 ? correct / attempts : 0.5;
};

const createEmptyWordStats = (): WordStats => {
	return {
		attempts: 0,
		correct: 0,
		accuracy: 0,
		lastAttemptAt: null,
		memoryScore: 0,
		deToFrAttempts: 0,
		deToFrCorrect: 0,
		deToFrMemoryScore: 0,
		frToDeAttempts: 0,
		frToDeCorrect: 0,
		frToDeMemoryScore: 0,
	};
};

type PracticePageProps = {
	token: string;
};

const NEW_WORD_EXPLORATION_CHANCE = 0.03;

const parseTags = (raw: string | null | undefined): string[] => {
	if (!raw) {
		return [];
	}
	try {
		const parsed = JSON.parse(raw);
		if (Array.isArray(parsed)) {
			return parsed.filter((tag) => typeof tag === "string" && tag.trim().length > 0);
		}
	} catch {
		return raw
			.split(",")
			.map((tag) => tag.trim())
			.filter((tag) => tag.length > 0);
	}
	return [];
};

const parseMetadata = (raw: string | null | undefined): Record<string, string> | null => {
	if (!raw) {
		return null;
	}
	try {
		const parsed = JSON.parse(raw);
		if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
			return null;
		}
		const entries = Object.entries(parsed)
			.filter(([, value]) => value !== null && value !== undefined && `${value}`.trim().length > 0)
			.map(([key, value]) => [key, `${value}`] as const);
		if (entries.length === 0) {
			return null;
		}
		return Object.fromEntries(entries);
	} catch {
		return null;
	}
};

const getPronounFromGender = (gender: string | null | undefined): string | null => {
	if (!gender) {
		return null;
	}
	const g = gender.trim().toLowerCase();
	if (g === "m" || g.includes("masc")) {
		return "der";
	}
	if (g === "f" || g.includes("fem")) {
		return "die";
	}
	if (g === "n" || g.includes("neut")) {
		return "das";
	}
	if (g.includes("pl")) {
		return "die";
	}
	return null;
};

const getPronounBadgeClass = (gender: string | null | undefined): string => {
	if (!gender) {
		return "border border-slate-200 bg-slate-50 text-slate-600";
	}
	const g = gender.trim().toLowerCase();
	if (g === "f" || g.includes("fem")) {
		return "border border-pink-200 bg-pink-50 text-pink-600";
	}
	if (g === "m" || g.includes("masc")) {
		return "border border-sky-200 bg-sky-50 text-sky-600";
	}
	if (g === "n" || g.includes("neut")) {
		return "border border-slate-200 bg-slate-100 text-slate-600";
	}
	return "border border-slate-200 bg-slate-50 text-slate-600";
};

const formatMetaKey = (key: string): string => {
	const cleaned = key.replace(/[_-]+/g, " ").trim();
	if (!cleaned) {
		return key;
	}
	return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
};

const normalizeAnswer = (value: string) => {
	return value
		.trim()
		.toLowerCase()
		.replace(/ß/g, "ss")
		.replace(/œ/g, "oe")
		.replace(/æ/g, "ae")
		.replace(/ä/g, "ae")
		.replace(/ö/g, "oe")
		.replace(/ü/g, "ue")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/\s+/g, " ");
};

const normalizeSentenceAnswer = (value: string) => {
	return normalizeAnswer(value).replace(/[^\p{L}\p{N},]+/gu, "");
};

const getEditDistance = (a: string, b: string) => {
	if (a === b) {
		return 0;
	}
	const rows = a.length + 1;
	const cols = b.length + 1;
	const dp: number[][] = Array.from({ length: rows }, () => Array(cols).fill(0));

	for (let i = 0; i < rows; i += 1) {
		dp[i][0] = i;
	}
	for (let j = 0; j < cols; j += 1) {
		dp[0][j] = j;
	}

	for (let i = 1; i < rows; i += 1) {
		for (let j = 1; j < cols; j += 1) {
			const cost = a[i - 1] === b[j - 1] ? 0 : 1;
			dp[i][j] = Math.min(
				dp[i - 1][j] + 1,
				dp[i][j - 1] + 1,
				dp[i - 1][j - 1] + cost
			);
		}
	}

	return dp[a.length][b.length];
};

const isCloseEnough = (rawAnswer: string, rawExpected: string) => {
	const answer = normalizeAnswer(rawAnswer);
	const expected = normalizeAnswer(rawExpected);
	if (answer === expected) {
		return true;
	}
	if (!answer || !expected) {
		return false;
	}
	const distance = getEditDistance(answer, expected);
	const maxLen = Math.max(answer.length, expected.length);
	// Keep typo forgiveness conservative: small words allow only 1 edit.
	const allowedDistance = maxLen <= 12 ? 1 : 2;
	return distance <= allowedDistance;
};

const isExactMatch = (rawAnswer: string, rawExpected: string) => {
	return normalizeAnswer(rawAnswer) === normalizeAnswer(rawExpected);
};

const isSentenceCloseEnough = (rawAnswer: string, rawExpected: string) => {
	const answer = normalizeSentenceAnswer(rawAnswer);
	const expected = normalizeSentenceAnswer(rawExpected);
	if (answer === expected) {
		return true;
	}
	if (!answer || !expected) {
		return false;
	}
	const distance = getEditDistance(answer, expected);
	const maxLen = Math.max(answer.length, expected.length);
	const allowedDistance = maxLen <= 12 ? 1 : 2;
	return distance <= allowedDistance;
};

const isSentenceExactMatch = (rawAnswer: string, rawExpected: string) => {
	return normalizeSentenceAnswer(rawAnswer) === normalizeSentenceAnswer(rawExpected);
};

const getSentenceClosestMatch = (rawAnswer: string, expectedList: string[]) => {
	if (expectedList.length === 0) {
		return "";
	}
	const normalizedAnswer = normalizeSentenceAnswer(rawAnswer);
	let best = expectedList[0];
	let bestDistance = getEditDistance(normalizeSentenceAnswer(best), normalizedAnswer);
	for (const option of expectedList.slice(1)) {
		const distance = getEditDistance(normalizeSentenceAnswer(option), normalizedAnswer);
		if (distance < bestDistance) {
			bestDistance = distance;
			best = option;
		}
	}
	return best;
};

const evaluateSentenceAnswer = (rawAnswer: string, expectedList: string[]) => {
	const exactMatch = expectedList.find((item) => isSentenceExactMatch(rawAnswer, item));
	if (exactMatch) {
		return { status: "correct" as const, closest: exactMatch };
	}
	const closeMatches = expectedList.filter((item) => isSentenceCloseEnough(rawAnswer, item));
	if (closeMatches.length > 0) {
		return { status: "typo" as const, closest: getSentenceClosestMatch(rawAnswer, closeMatches) };
	}
	return { status: "wrong" as const, closest: getSentenceClosestMatch(rawAnswer, expectedList) };
};

const normalizeToken = (value: string) => {
	return value
		.toLowerCase()
		.replace(/^[^\p{L}\p{N}]+/gu, "")
		.replace(/[^\p{L}\p{N}]+$/gu, "");
};

const extractTokenWords = (value: string) => {
	return value
		.split(/\s+/)
		.map((part) => normalizeToken(part))
		.filter((part) => part.length > 0);
};

const renderMarkdown = (value: string) => {
	const raw = marked.parse(value, { breaks: true }) as string;
	return DOMPurify.sanitize(raw);
};

const PracticePage = ({ token }: PracticePageProps) => {
	const { isChatOpen, setChatOpen } = useChatLayout();
	const [words, setWords] = useState<Word[]>([]);
	const [wordStats, setWordStats] = useState<Record<number, WordStats>>({});
	const [current, setCurrent] = useState<Word | null>(null);
	const [direction, setDirection] = useState<Direction>("de->fr");
	const [answer, setAnswer] = useState("");
	const [feedback, setFeedback] = useState<{ status: "idle" | "correct" | "typo" | "wrong"; correct?: string }>({
		status: "idle",
	});
	const [loading, setLoading] = useState(true);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState("");
	const [startTime, setStartTime] = useState<number | null>(null);
	const [hintTypeTagsUsed, setHintTypeTagsUsed] = useState(false);
	const [hintLettersUsed, setHintLettersUsed] = useState(false);
	const [showMoreInfo, setShowMoreInfo] = useState(false);
	const [sentenceCard, setSentenceCard] = useState<AiSentenceResult | null>(null);
	const [sentenceMeta, setSentenceMeta] = useState<{ person: string; tense: string; form: string } | null>(null);
	const [sentenceAnswer, setSentenceAnswer] = useState("");
	const [sentenceFeedback, setSentenceFeedback] = useState<{
		status: "idle" | "correct" | "typo" | "wrong";
		closest?: string;
	}>(() => ({ status: "idle" }));
	const [sentenceLoading, setSentenceLoading] = useState(false);
	const [sentenceError, setSentenceError] = useState("");
	const [sentenceExplainLoading, setSentenceExplainLoading] = useState(false);
	const [sentenceExplanation, setSentenceExplanation] = useState<string | null>(null);
	const [sentenceExplainError, setSentenceExplainError] = useState("");
	const [sentenceHoveredIndex, setSentenceHoveredIndex] = useState<number | null>(null);
	const [sentenceActiveIndex, setSentenceActiveIndex] = useState<number | null>(null);
	const [chatMessages, setChatMessages] = useState<AiChatMessage[]>([]);
	const [chatInput, setChatInput] = useState("");
	const [chatLoading, setChatLoading] = useState(false);
	const [chatError, setChatError] = useState("");

	useEffect(() => {
		setLoading(true);
		type StatsRow = {
			id: number;
			attempts?: number;
			correct?: number;
			accuracy?: number;
			lastAttemptAt?: number | null;
			memoryScore?: number;
			deToFrAttempts?: number;
			deToFrCorrect?: number;
			deToFrMemoryScore?: number;
			frToDeAttempts?: number;
			frToDeCorrect?: number;
			frToDeMemoryScore?: number;
		};

		Promise.all([
			api.get<{ words: Word[] }>("/words"),
			api.get<{ words: StatsRow[] }>("/stats/words"),
		])
			.then(([wordsData, statsData]) => {
				const fetchedWords = wordsData.words ?? [];
				const statsMap: Record<number, WordStats> = {};
				for (const row of statsData.words ?? []) {
					statsMap[row.id] = {
						attempts: row.attempts ?? 0,
						correct: row.correct ?? 0,
						accuracy: row.accuracy ?? 0,
						lastAttemptAt: row.lastAttemptAt ?? null,
						memoryScore: row.memoryScore ?? 0,
						deToFrAttempts: row.deToFrAttempts ?? 0,
						deToFrCorrect: row.deToFrCorrect ?? 0,
						deToFrMemoryScore: row.deToFrMemoryScore ?? 0,
						frToDeAttempts: row.frToDeAttempts ?? 0,
						frToDeCorrect: row.frToDeCorrect ?? 0,
						frToDeMemoryScore: row.frToDeMemoryScore ?? 0,
					};
				}
				setWords(fetchedWords);
				setWordStats(statsMap);
				setError("");
			})
			.catch((err) => setError(err.message))
			.finally(() => setLoading(false));
	}, [token]);

	const getAccuracy = useCallback((wordId: number) => {
		return wordStats[wordId]?.accuracy ?? 0.5;
	}, [wordStats]);

	const scoreWord = useCallback((word: Word, lastWordId?: number) => {
		const accuracy = getAccuracy(word.id);
		const stats = wordStats[word.id];
		const daysSince = stats?.lastAttemptAt
			? Math.max(0, (Date.now() - stats.lastAttemptAt) / 86_400_000)
			: null;
		const recencyBonus = daysSince === null ? 0 : Math.min(250, 50 * daysSince);
		const memoryBonus = stats?.memoryScore ?? 0;
		let score = 1 + (1 - accuracy) * 3 + recencyBonus + memoryBonus;
		if (lastWordId && lastWordId === word.id && words.length > 1) {
			score *= 0.3;
		}
		return Math.max(score, 0.1);
	}, [getAccuracy, wordStats, words.length]);

	const chooseDirection = useCallback((wordId: number): Direction => {
		const stats = wordStats[wordId];
		if (!stats) {
			return Math.random() > 0.5 ? "de->fr" : "fr->de";
		}
		if (stats.deToFrMemoryScore !== stats.frToDeMemoryScore) {
			const preferDeToFr = stats.deToFrMemoryScore > stats.frToDeMemoryScore;
			return Math.random() < 0.75 ? (preferDeToFr ? "de->fr" : "fr->de") : (preferDeToFr ? "fr->de" : "de->fr");
		}
		const deFrAcc = computeDirectionAccuracy(stats.deToFrAttempts, stats.deToFrCorrect);
		const frDeAcc = computeDirectionAccuracy(stats.frToDeAttempts, stats.frToDeCorrect);
		const preferFrDe = frDeAcc < deFrAcc;
		return Math.random() < (preferFrDe ? 0.7 : 0.3) ? "fr->de" : "de->fr";
	}, [wordStats]);

	const resetSentenceState = useCallback(() => {
		setSentenceCard(null);
		setSentenceMeta(null);
		setSentenceAnswer("");
		setSentenceFeedback({ status: "idle" });
		setSentenceLoading(false);
		setSentenceError("");
		setSentenceExplainLoading(false);
		setSentenceExplainError("");
		setSentenceHoveredIndex(null);
		setSentenceActiveIndex(null);
	}, []);

	const handleSentenceActiveToggle = useCallback((index: number) => {
		setSentenceActiveIndex((currentIndex) => (currentIndex === index ? null : index));
	}, []);

	const pickNextWord = useCallback((lastWordId?: number) => {
		if (words.length === 0) {
			setCurrent(null);
			return;
		}

		const unseenWords = words.filter((word) => {
			const stats = wordStats[word.id];
			return !stats?.lastAttemptAt;
		});

		if (unseenWords.length > 0 && Math.random() < NEW_WORD_EXPLORATION_CHANCE) {
			const index = Math.floor(Math.random() * unseenWords.length);
			const nextWord = unseenWords[index];
			setCurrent(nextWord);
			setDirection(chooseDirection(nextWord.id));
			setAnswer("");
			setFeedback({ status: "idle" });
			setHintTypeTagsUsed(false);
			setHintLettersUsed(false);
			setShowMoreInfo(false);
			resetSentenceState();
			setStartTime(Date.now());
			return;
		}

		const weights = words.map((word) => scoreWord(word, lastWordId));
		const total = weights.reduce((sum, value) => sum + value, 0);
		let threshold = Math.random() * total;
		let nextIndex = 0;
		for (let i = 0; i < words.length; i += 1) {
			threshold -= weights[i];
			if (threshold <= 0) {
				nextIndex = i;
				break;
			}
		}
		const nextWord = words[nextIndex];
		setCurrent(nextWord);
		setDirection(chooseDirection(nextWord.id));
		setAnswer("");
		setFeedback({ status: "idle" });
		setHintTypeTagsUsed(false);
		setHintLettersUsed(false);
		setShowMoreInfo(false);
		resetSentenceState();
		setStartTime(Date.now());
	}, [chooseDirection, resetSentenceState, scoreWord, words, wordStats]);

	useEffect(() => {
		if (!loading && !current) {
			pickNextWord();
		}
	}, [current, loading, pickNextWord]);

	const submitAnswer = async () => {
		if (!current || submitting) {
			return;
		}
		const expected = direction === "de->fr" ? current.french : current.german;
		const isExact = isExactMatch(answer, expected);
		const isAccepted = isExact || isCloseEnough(answer, expected);
		const typoUsed = isAccepted && !isExact;
		const hint1Used = hintTypeTagsUsed;
		const hint2Used = hintLettersUsed;
		setSubmitting(true);
		try {
			const result = await api.post<AttemptResponse>("/practice/attempt", {
				word_id: current.id,
				direction,
				is_correct: isAccepted,
				answered_text: answer,
				response_time_ms: startTime ? Date.now() - startTime : null,
				hint_1_used: hint1Used,
				hint_2_used: hint2Used,
				typo_used: typoUsed,
			});
			setWordStats((prev) => {
				const existing = prev[current.id] ?? createEmptyWordStats();
				const fallbackNextMemory = getNextMemoryScore(
					direction === "de->fr" ? existing.deToFrMemoryScore : existing.frToDeMemoryScore,
					isAccepted,
					hint1Used,
					hint2Used,
					typoUsed
				);
				const deToFrAttempts = result.wordStats?.deToFrAttempts ?? (direction === "de->fr" ? existing.deToFrAttempts + 1 : existing.deToFrAttempts);
				const deToFrCorrect = result.wordStats?.deToFrCorrect ?? (direction === "de->fr" ? existing.deToFrCorrect + (isAccepted ? 1 : 0) : existing.deToFrCorrect);
				const deToFrMemoryScore = result.wordStats?.deToFrMemoryScore ?? (direction === "de->fr" ? fallbackNextMemory : existing.deToFrMemoryScore);
				const frToDeAttempts = result.wordStats?.frToDeAttempts ?? (direction === "fr->de" ? existing.frToDeAttempts + 1 : existing.frToDeAttempts);
				const frToDeCorrect = result.wordStats?.frToDeCorrect ?? (direction === "fr->de" ? existing.frToDeCorrect + (isAccepted ? 1 : 0) : existing.frToDeCorrect);
				const frToDeMemoryScore = result.wordStats?.frToDeMemoryScore ?? (direction === "fr->de" ? fallbackNextMemory : existing.frToDeMemoryScore);
				const attempts = deToFrAttempts + frToDeAttempts;
				const correct = deToFrCorrect + frToDeCorrect;
				const accuracy = attempts > 0 ? correct / attempts : 0;
				return {
					...prev,
					[current.id]: {
						attempts,
						correct,
						accuracy,
						lastAttemptAt: Date.now(),
						memoryScore: Math.max(deToFrMemoryScore, frToDeMemoryScore),
						deToFrAttempts,
						deToFrCorrect,
						deToFrMemoryScore,
						frToDeAttempts,
						frToDeCorrect,
						frToDeMemoryScore,
					},
				};
			});
			setFeedback({ status: isAccepted ? (isExact ? "correct" : "typo") : "wrong", correct: expected });
		} catch (err) {
			setError((err as Error).message);
		} finally {
			setSubmitting(false);
		}
	};

	const handleNext = () => {
		pickNextWord(current?.id);
	};

	const handleGenerateSentence = async () => {
		if (!current || sentenceLoading) {
			return;
		}
		const origin = direction === "de->fr" ? "de" : "fr";
		const target = direction === "de->fr" ? "fr" : "de";
		const originWord = direction === "de->fr" ? current.german : current.french;
		if (!originWord || !originWord.trim()) {
			return;
		}
		setSentenceLoading(true);
		setSentenceError("");
		setSentenceCard(null);
		setSentenceMeta(null);
		setSentenceAnswer("");
		setSentenceFeedback({ status: "idle" });
		setSentenceExplainError("");
		setSentenceHoveredIndex(null);
		setSentenceActiveIndex(null);
		try {
			const response = await api.post<AiUseInSentenceResponse>("/ai/use-in-sentence", {
				word: originWord,
				origin,
				target,
				difficulty: 1, // later let the user select the difficulty
			});
			setSentenceCard(response.result);
			setSentenceMeta({ person: response.person, tense: response.tense, form: response.form });
		} catch (err) {
			setSentenceError((err as Error).message);
		} finally {
			setSentenceLoading(false);
		}
	};

	const handleSentenceSubmit = () => {
		if (!sentenceCard || sentenceFeedback.status !== "idle") {
			return;
		}
		if (!sentenceAnswer.trim()) {
			return;
		}
		const translations = sentenceCard.translation ?? [];
		const evaluation = evaluateSentenceAnswer(sentenceAnswer, translations);
		setSentenceFeedback({ status: evaluation.status, closest: evaluation.closest });
	};

	const handleExplainSentence = async () => {
		if (!sentenceCard || sentenceExplainLoading) {
			return;
		}
		const expected = sentenceFeedback.closest ?? sentenceCard.translation?.[0] ?? "";
		if (!expected) {
			return;
		}
		const lang = "fr";
		const sourceLang = direction === "de->fr" ? "de" : "fr";
		const targetLang = direction === "de->fr" ? "fr" : "de";
		setChatOpen(true);
		setSentenceExplainLoading(true);
		setSentenceExplainError("");
		setChatError("");
		try {
			const response = await api.post<AiExplainResponse>("/ai/explain", {
				input: sentenceAnswer,
				expected,
				lang,
				explanationLanguage: lang,
				sourceLang,
				targetLang,
				originalSentence: sentenceCard.sentence,
			});
			setSentenceExplanation(response.explanation);
			setChatMessages([{ role: "assistant", content: response.explanation }]);
			setChatInput("");
		} catch (err) {
			setSentenceExplainError((err as Error).message);
		} finally {
			setSentenceExplainLoading(false);
		}
	};

	const handleChatSubmit = async () => {
		if (!sentenceExplanation || chatLoading) {
			return;
		}
		const message = chatInput.trim();
		if (!message) {
			return;
		}
		const nextMessages: AiChatMessage[] = [...chatMessages, { role: "user", content: message }];
		setChatMessages(nextMessages);
		setChatInput("");
		setChatLoading(true);
		setChatError("");
		try {
			const response = await api.post<AiExplainFollowupResponse>("/ai/explain-followup", {
				messages: nextMessages,
				lang: "fr",
			});
			setChatMessages((prev) => [...prev, { role: "assistant", content: response.answer }]);
		} catch (err) {
			setChatError((err as Error).message);
		} finally {
			setChatLoading(false);
		}
	};

	const prompt = direction === "de->fr" ? "Traduire en francais" : "Traduire en allemand";
	const promptWord = direction === "de->fr" ? current?.german : current?.french;
	const expectedWord = direction === "de->fr" ? current?.french : current?.german;
	const beforeAnswer = feedback.status === "idle";
	const isAccepted = feedback.status === "correct" || feedback.status === "typo";
	const isCorrect = feedback.status === "correct";
	const isTypoAccepted = feedback.status === "typo";
	const tags = useMemo(() => parseTags(current?.tags), [current?.tags]);
	const metadata = useMemo(() => parseMetadata(current?.metadata), [current?.metadata]);
	const metadataEntries = useMemo(() => {
		if (!metadata) {
			return [] as { key: string; label: string; value: string }[];
		}
		return Object.entries(metadata).map(([key, value]) => ({
			key,
			label: formatMetaKey(key),
			value,
		}));
	}, [metadata]);
	const pronoun = getPronounFromGender(current?.gender);
	const pronounBadgeClass = getPronounBadgeClass(current?.gender);
	const answerTextColor = isTypoAccepted
		? "text-orange-600"
		: isCorrect
			? "text-(--green-600)"
			: "text-(--pink)";
	const isPromptGerman = direction === "de->fr";
	const isAnswerGerman = direction === "fr->de";
	const primaryWord = beforeAnswer ? promptWord : feedback.correct;
	const primaryWordIsGerman = beforeAnswer ? isPromptGerman : isAnswerGerman;
	const secondaryWord = beforeAnswer ? null : promptWord;
	const secondaryWordIsGerman = !beforeAnswer && isPromptGerman;
	const displayPrimaryWord = capitalizeFirstLetter(primaryWord);
	const displaySecondaryWord = capitalizeFirstLetter(secondaryWord);
	const isNewWord = current ? !(wordStats[current.id]?.lastAttemptAt) : false;
	const tagKeyPrefix = current ? `${current.id}` : "word";
	const typoSuggestion = !beforeAnswer && isTypoAccepted ? capitalizeFirstLetter(feedback.correct) : null;
	const sentenceTranslations = sentenceCard?.translation ?? [];
	const sentenceTokens = useMemo(() => {
		if (!sentenceCard?.sentence) {
			return [] as string[];
		}
		return sentenceCard.sentence.split(/\s+/).filter((token) => token.length > 0);
	}, [sentenceCard?.sentence]);
	const sentenceTokenData = useMemo(() => {
		const tokens = sentenceTokens;
		const translations = tokens.map(() => new Set<string>());
		const relatedIndices = tokens.map(() => new Set<number>());
		const normalizedSentence = tokens.map((token) => normalizeToken(token));
		if (!sentenceCard?.words || tokens.length === 0) {
			return {
				translations: translations.map((set) => Array.from(set)),
				relatedIndices: relatedIndices.map((set) => Array.from(set)),
			};
		}

		Object.entries(sentenceCard.words).forEach(([tokenText, translationText]) => {
			const tokenWords = extractTokenWords(tokenText);
			const translationWords = extractTokenWords(translationText);
			if (tokenWords.length === 0 && translationWords.length === 0) {
				return;
			}
			const matchedIndices = normalizedSentence
				.map((word, index) =>
					word && (tokenWords.includes(word) || translationWords.includes(word)) ? index : -1
				)
				.filter((index) => index >= 0);
			if (matchedIndices.length === 0) {
				return;
			}
			matchedIndices.forEach((index) => {
				translations[index].add(translationText);
				matchedIndices.forEach((relatedIndex) => relatedIndices[index].add(relatedIndex));
			});
		});

		return {
			translations: translations.map((set) => Array.from(set)),
			relatedIndices: relatedIndices.map((set) => Array.from(set)),
		};
	}, [sentenceCard?.words, sentenceTokens]);
	const sentenceAnswerColor = sentenceFeedback.status === "typo"
		? "text-orange-600"
		: sentenceFeedback.status === "correct"
			? "text-(--green-600)"
			: sentenceFeedback.status === "wrong"
				? "text-(--pink)"
				: "text-(--ink)";
	const sentenceCardClass = sentenceFeedback.status === "idle"
		? "border-(--blue)/20 bg-white"
		: sentenceFeedback.status === "correct" || sentenceFeedback.status === "typo"
			? "border-(--green-600)/50 bg-green-50"
			: "border-(--pink)/50 bg-rose-50";
	const chatMessageHtml = useMemo(() => {
		return chatMessages.map((message) =>
			message.role === "assistant" ? renderMarkdown(message.content) : ""
		);
	}, [chatMessages]);
	const hintPattern = useMemo(() => {
		if (!expectedWord) {
			return "";
		}
		const trimmed = expectedWord.trim();
		if (!trimmed) {
			return "";
		}
		const firstLetter = trimmed.charAt(0).toUpperCase();
		const lettersCount = trimmed.replace(/\s+/g, "").length;
		if (lettersCount <= 1) {
			return firstLetter;
		}
		return `${firstLetter}${" _".repeat(lettersCount - 1)}`;
	}, [expectedWord]);
	const cardFeedbackClass = beforeAnswer
		? isNewWord
			? "border-purple-300 bg-purple-50"
			: "border-(--blue)/20 bg-white"
		: isAccepted
			? "border-(--green-600)/50 bg-green-50"
			: "border-(--pink)/50 bg-rose-50";

	return (
		<div className="space-y-6">
			<PracticeHeader />
			<div className={`flex flex-col gap-6 ${isChatOpen ? "md:flex-row" : ""}`}>
				<div className={`w-full ${isChatOpen ? "md:w-[80%]" : ""}`}>
					{loading ? (
						<p className="text-sm text-(--muted)">Chargement des mots...</p>
					) : error ? (
						<p className="text-sm text-(--pink)">{error}</p>
					) : current ? (
						<>
							<WordCard
								prompt={prompt}
								beforeAnswer={beforeAnswer}
								isNewWord={isNewWord}
								cardFeedbackClass={cardFeedbackClass}
								pronoun={pronoun}
								pronounBadgeClass={pronounBadgeClass}
								displayPrimaryWord={displayPrimaryWord}
								displaySecondaryWord={displaySecondaryWord}
								primaryWordIsGerman={primaryWordIsGerman}
								secondaryWordIsGerman={secondaryWordIsGerman}
								hintTypeTagsUsed={hintTypeTagsUsed}
								hintLettersUsed={hintLettersUsed}
								onHintTypeTags={() => setHintTypeTagsUsed(true)}
								onHintLetters={() => setHintLettersUsed(true)}
								category={current.category}
								tags={tags}
								hintPattern={hintPattern}
								metadataEntries={metadataEntries}
								showMoreInfo={showMoreInfo}
								onToggleMoreInfo={() => setShowMoreInfo((value) => !value)}
								tagKeyPrefix={tagKeyPrefix}
							/>

							<AnswerActions
								beforeAnswer={beforeAnswer}
								isAccepted={isAccepted}
								answerTextColor={answerTextColor}
								answer={answer}
								onAnswerChange={setAnswer}
								onEnter={beforeAnswer ? submitAnswer : handleNext}
								primaryLabel={beforeAnswer ? (submitting ? "Enregistrement..." : "Valider") : "Mot suivant"}
								onPrimaryClick={beforeAnswer ? submitAnswer : handleNext}
								primaryDisabled={beforeAnswer ? submitting || answer.trim().length === 0 : false}
								showSecondary={!beforeAnswer}
								secondaryLabel={sentenceLoading ? "Generation..." : "Utiliser dans une phrase"}
								onSecondaryClick={handleGenerateSentence}
								secondaryDisabled={sentenceLoading}
								typoSuggestion={typoSuggestion}
							/>

							<SentenceSection
								sentenceError={sentenceError}
								sentenceTokens={sentenceTokens}
								sentenceTokenTranslations={sentenceTokenData.translations}
								sentenceTokenRelatedIndices={sentenceTokenData.relatedIndices}
								sentenceMeta={sentenceMeta}
								sentenceTranslations={sentenceTranslations}
								sentenceHoveredIndex={sentenceHoveredIndex}
								sentenceActiveIndex={sentenceActiveIndex}
								onSentenceHover={setSentenceHoveredIndex}
								onSentenceActiveToggle={handleSentenceActiveToggle}
								sentenceAnswer={sentenceAnswer}
								onSentenceAnswerChange={setSentenceAnswer}
								onSentenceSubmit={handleSentenceSubmit}
								sentenceFeedback={sentenceFeedback}
								sentenceAnswerColor={sentenceAnswerColor}
								sentenceCardClass={sentenceCardClass}
								sentenceExplainLoading={sentenceExplainLoading}
								onExplainSentence={handleExplainSentence}
								sentenceExplainError={sentenceExplainError}
								isVisible={Boolean(sentenceCard)}
							/>
						</>
					) : (
						<p className="text-sm text-(--muted)">Aucun mot. Ajoute des mots pour commencer.</p>
					)}
				</div>
				{isChatOpen ? (
					<div className="w-full md:w-[520px] md:max-w-[520px]">
						<SentenceChatPanel
							explanation={sentenceExplanation}
							chatMessages={chatMessages}
							chatMessageHtml={chatMessageHtml}
							chatInput={chatInput}
							onChatInputChange={setChatInput}
							onChatSubmit={handleChatSubmit}
							chatLoading={chatLoading}
							chatError={chatError}
						/>
					</div>
				) : null}
			</div>
		</div>
	);
};

export default PracticePage;
