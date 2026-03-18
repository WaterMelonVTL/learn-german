import { Hono } from "hono";
import { eq, sql } from "drizzle-orm";
import OpenAI from "openai";
import { createDb } from "../db";
import { practiceStats, words } from "../db/schema";
import { isNonEmptyString } from "../utils/validation";
import type { AppBindings } from "../types";

type LangCode = "de" | "fr" | "en";

type KnownWord = {
	id: number;
	german: string;
	french: string;
};

export const aiRoutes = new Hono<AppBindings>();

const normalizeLang = (value: unknown): LangCode | null => {
	if (typeof value !== "string") {
		return null;
	}
	const trimmed = value.trim().toLowerCase();
	if (trimmed === "de" || trimmed === "german" || trimmed === "deutsch") {
		return "de";
	}
	if (trimmed === "fr" || trimmed === "french" || trimmed === "francais") {
		return "fr";
	}
	if (trimmed === "en" || trimmed === "english") {
		return "en";
	}
	return null;
};

const randomChoice = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];

const fetchSuggestedWords = async (
	db: ReturnType<typeof createDb>,
	userId: number
): Promise<KnownWord[]> => {
	const rows = await db
		.select({
			wordId: practiceStats.wordId,
			attempts: sql<number>`coalesce(sum(${practiceStats.attemptsTotal}), 0)`,
			correct: sql<number>`coalesce(sum(${practiceStats.correctTotal}), 0)`,
			memoryScore: sql<number>`coalesce(max(${practiceStats.memoryScore}), 0)`,
		})
		.from(practiceStats)
		.where(eq(practiceStats.userId, userId))
		.groupBy(practiceStats.wordId);

	if (rows.length === 0) {
		return [];
	}

	const accuracySorted = [...rows]
		.filter((row) => row.attempts > 0)
		.sort((a, b) => b.correct / b.attempts - a.correct / a.attempts)
		.slice(0, 10)
		.map((row) => row.wordId);

	const memorySorted = [...rows]
		.sort((a, b) => (b.memoryScore ?? 0) - (a.memoryScore ?? 0))
		.slice(0, 10)
		.map((row) => row.wordId);

	const uniqueIds = Array.from(new Set([...accuracySorted, ...memorySorted]));
	if (uniqueIds.length === 0) {
		return [];
	}

	const list = await db
		.select({
			id: words.id,
			german: words.german,
			french: words.french,
		})
		.from(words)
		.where(sql`${words.id} in (${sql.join(uniqueIds.map((id) => sql`${id}`), sql`, `)})`);

	return list;
};

const buildSuggestedWordList = (list: KnownWord[], origin: LangCode, target: LangCode) => {
	if (list.length === 0) {
		return "";
	}
	return list
		.map((word) => {
			const originText = origin === "de" ? word.german : word.french;
			const targetText = target === "de" ? word.german : word.french;
			return `${originText} -> ${targetText}`;
		})
		.join(", ");
};

aiRoutes.post("/ai/use-in-sentence", async (c) => {
	const user = c.get("user");
	const body = await c.req.json().catch(() => null);
	if (!body) {
		return c.json({ error: "Invalid JSON" }, 400);
	}

	const { word, origin, target, difficulty } = body as Record<string, unknown>;
	if (!isNonEmptyString(word)) {
		return c.json({ error: "Word is required" }, 400);
	}

	const originLang = normalizeLang(origin);
	const targetLang = normalizeLang(target);
	if (!originLang || !targetLang || originLang === targetLang) {
		return c.json({ error: "Invalid origin or target language" }, 400);
	}

	const difficultyValue = Number(difficulty);
	if (![1, 2, 3].includes(difficultyValue)) {
		return c.json({ error: "Difficulty must be 1, 2, or 3" }, 400);
	}

	const personOptions = originLang === "de"
		? ["ich", "du", "er/sie", "wir", "ihr", "sie"]
		: ["je", "tu", "il/elle", "nous", "vous", "ils/elles"];
	const tenseOptions = difficultyValue === 1
		? ["present"]
		: difficultyValue === 2
			? ["present", "past"]
			: ["present", "past", "future"];
	const formOptions = ["affirmation", "closed question", "open question"];

	const chosenPerson = randomChoice(personOptions);
	const chosenTense = randomChoice(tenseOptions);
	const chosenForm = randomChoice(formOptions);

	const db = createDb(c.env.DB);
	const suggestedWords = await fetchSuggestedWords(db, user.id);
	const suggestedList = buildSuggestedWordList(suggestedWords, originLang, targetLang);

	const extraWordHint = suggestedList.length > 0
		? `Try to include at least one additional word from this list: ${suggestedList}.`
		: "";

	const client = new OpenAI({ apiKey: c.env.OPENAI_API_KEY });

	const response = await client.responses.create({
		model: "gpt-4o-mini-2024-07-18",
		input: [
			{
				role: "system",
				content: [
					{
						type: "input_text",
						text: "You are a language tutor. Follow the requested constraints and return JSON only.",
					},
				],
			},
			{
				role: "user",
				content: [
					{
						type: "input_text",
						text: [
							`Origin language: ${originLang}.`,
							`Target language: ${targetLang}.`,
							`Required word: ${word.trim()}.`,
							`Use the person: ${chosenPerson}.`,
							`Use the tense: ${chosenTense}.`,
							`Form: ${chosenForm}.`,
							`Difficulty: ${difficultyValue} (higher means longer and more complex).`,
							"Sentence must be original and only in the origin language.",
							"Return at least one accepted translation in the target language.",
							"Provide word-by-word translations as an array of {token, translation} entries.",
							"If multiple translations are valid, include them in the translation array.",
							extraWordHint,
						].filter((line) => line.length > 0).join("\n"),
					},
				],
			},
		],
		text: {
			format: {
				type: "json_schema",
				name: "use_in_sentence",
				strict: true,
				schema: {
					type: "object",
					properties: {
						sentence: { type: "string" },
						translation: { type: "array", items: { type: "string" } },
						words: {
							type: "array",
							items: {
								type: "object",
								properties: {
									token: { type: "string" },
									translation: { type: "string" },
								},
								required: ["token", "translation"],
								additionalProperties: false,
							},
						},
					},
					required: ["sentence", "translation", "words"],
					additionalProperties: false,
				},
			},
		},
	});

	const rawOutput = response.output_text ?? "";
	try {
		const payload = JSON.parse(rawOutput) as {
			sentence: string;
			translation: string[];
			words: Array<{ token: string; translation: string }>;
		};
		const words = Object.fromEntries(
			(payload.words ?? [])
				.filter((entry) => entry && typeof entry.token === "string" && typeof entry.translation === "string")
				.map((entry) => [entry.token, entry.translation])
		);
		return c.json({
			ok: true,
			person: chosenPerson,
			tense: chosenTense,
			form: chosenForm,
			result: {
				sentence: payload.sentence,
				translation: payload.translation,
				words,
			},
		});
	} catch {
		return c.json({ error: "AI response was not valid JSON" }, 502);
	}
});

aiRoutes.post("/ai/explain", async (c) => {
	const body = await c.req.json().catch(() => null);
	if (!body) {
		return c.json({ error: "Invalid JSON" }, 400);
	}

	const { input, expected, lang } = body as Record<string, unknown>;
	if (!isNonEmptyString(input) || !isNonEmptyString(expected)) {
		return c.json({ error: "input and expected are required" }, 400);
	}
	const language = normalizeLang(lang) ?? "en";

	const client = new OpenAI({ apiKey: c.env.OPENAI_API_KEY });
	const response = await client.responses.create({
		model: "gpt-4o-mini-2024-07-18",
		input: [
			{
				role: "system",
				content: [
					{
						type: "input_text",
						text: `You are an enthusiastic, patient, and pedagogical language tutor. Your goal is to make the user understand the *logic* and *rules* of the language, not just point out mistakes. 
                    Adopt a friendly, encouraging, and fun tone (use informal 'tu' if explaining in French). 
                    Use analogies, simple formatting (bolding, bullet points), and clear, memorable explanations. Always validate the user's effort.`
					},
				],
			},
			{
				role: "user",
				content: [
					{
						type: "input_text",
						text: [
							`Explain  in ${language} the following translation attempt.`,
							"",
							`User input: "${input.trim()}"`,
							`Expected answer: "${expected.trim()}"`,
							"",
							"INSTRUCTIONS FOR YOUR EXPLANATION:",
							"1. **Root Cause Analysis (The 'Why'):** Don't just say 'this is wrong'. Interpret *why* the user made the mistake. Did they apply French/English logic? Did they confuse two rules? Start by explaining the situation: 'Here, you applied the logic of X, but in this language, we think like Y.'",
							"2. **The Golden Rule:** Explain the core grammatical or structural rule they missed in a simple, memorable way. Generalize the rule before applying it to their specific sentence.",
							"3. **The Correction:** Show how the rule applies to the expected answer compared to their input.",
							"4. **Typo Policy:** Ignore minor typos (capitalization, missing accents, double letters like 'Spiele' vs 'Spielle') IF the grammar and structure are correct. Just add a tiny 'P.S.' at the end mentioning the typo, but congratulate them on getting the rule right.",
							"",
							"Output the explanation using clean markdown formatting for readability (use ## headings for sections if needed, bold key concepts)."
						].join("\n"),
					},
				],
			},
		],
	});

	const explanation = response.output_text?.trim();
	if (!explanation) {
		return c.json({ error: "AI response was empty" }, 502);
	}

	return c.json({ ok: true, explanation });
});

aiRoutes.post("/ai/explain-followup", async (c) => {
	const body = await c.req.json().catch(() => null);
	if (!body) {
		return c.json({ error: "Invalid JSON" }, 400);
	}

	const { messages, lang } = body as Record<string, unknown>;
	if (!Array.isArray(messages) || messages.length === 0) {
		return c.json({ error: "messages must be a non-empty array" }, 400);
	}

	const language = normalizeLang(lang) ?? "fr";
	const trimmedHistory = messages
		.filter((item) => item && typeof item === "object")
		.map((item) => item as Record<string, unknown>)
		.filter((item) => (item.role === "user" || item.role === "assistant") && typeof item.content === "string")
		.slice(-12);

	if (trimmedHistory.length === 0) {
		return c.json({ error: "messages must include user or assistant entries" }, 400);
	}

	const client = new OpenAI({ apiKey: c.env.OPENAI_API_KEY });
	const response = await client.responses.create({
		model: "gpt-4o-mini-2024-07-18",
		input: [
			{
				role: "system",
				content: `You are a friendly language tutor. Answer in ${language} using concise Markdown. Focus on the learner's question and keep responses short and clear.`,
			},
			...trimmedHistory.map((item) => ({
				role: item.role as "user" | "assistant",
				content: item.content as string,
			})),
		],
	});

	const answer = response.output_text?.trim();
	if (!answer) {
		return c.json({ error: "AI response was empty" }, 502);
	}

	return c.json({ ok: true, answer });
});
