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
						text: "You are an expert, native-level bilingual language tutor. Your goal is to create highly idiomatic, natural-sounding sentences for language learners. Never produce robotic or awkward phrasing. Follow the requested constraints strictly and return JSON only.",
					},
				],
			},
			{
				role: "user",
				content: [
					{
						type: "input_text",
						text: [
							`Task: Create a practice sentence in ${originLang} and provide its translations in ${targetLang}.`,
							`--- CONSTRAINTS ---`,
							`- Required word: "${word.trim()}"`,
							`- Grammatical Person: ${chosenPerson}`,
							`- Tense: ${chosenTense}`,
							`- Sentence Form: ${chosenForm}`,
							`- Difficulty Level: ${difficultyValue}/10 (Low = CEFR A1/A2 simple concepts; High = CEFR B2/C1 adding natural conversational sub-clauses or advanced vocabulary, but keeping it realistic).`,
							extraWordHint ? `- Context hint: ${extraWordHint}` : "",
							`--- GUIDELINES ---`,
							`1. NATURALNESS FIRST: The ${originLang} sentence MUST be highly idiomatic, logical, and commonly used in daily conversations. If the constraints make the sentence sound weird, adapt the context so it sounds perfectly natural to a native speaker.`,
							`2. MULTIPLE TRANSLATIONS: You MUST provide a robust list of 5 to 10 accepted translations in ${targetLang}. Actively include variations such as:`,
							`   - Different valid word orders (especially important for German).`,
							`   - Synonyms and different phrasing.`,
							`   - Formal vs. Informal registers where applicable (e.g., tu vs. vous / du vs. Sie).`,
							`   - **Mix & Match (Permutations):** If a sentence contains multiple independent variations (e.g., different question structures like "Voit-il..." vs "Est-ce qu'il voit...") AND valid synonyms (e.g., "...l'homme" vs "...l'humain"), you MUST cross-combine them. Output ALL natural permutations in the translation array (e.g., generate all 4 possible combinations).`,
							`3. CHUNK-BY-CHUNK MAPPING: For the 'words' array, break the ${originLang} sentence down. Do not translate strictly word-by-word if it destroys the meaning. Group idiomatic expressions, compound verbs, or negations into single, logical tokens (e.g., "ne ... pas" -> "not", or German separable verbs).`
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
						sentence: {
							type: "string",
							description: `The highly natural sentence in ${originLang}`
						},
						translation: {
							type: "array",
							items: { type: "string" },
							description: `List of diverse, valid translations in ${targetLang}`
						},
						words: {
							type: "array",
							items: {
								type: "object",
								properties: {
									token: { type: "string", description: "A word or a meaningful chunk of words." },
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

	const {
		input,
		expected,
		lang,
		explanationLanguage: explanationLanguageRaw,
		sourceLang: sourceLangRaw,
		targetLang: targetLangRaw,
		originalSentence,
	} = body as Record<string, unknown>;
	if (!isNonEmptyString(input) || !isNonEmptyString(expected)) {
		return c.json({ error: "input and expected are required" }, 400);
	}
	if (!isNonEmptyString(originalSentence)) {
		return c.json({ error: "originalSentence is required" }, 400);
	}
	const explanationLanguage = normalizeLang(explanationLanguageRaw ?? lang) ?? "en";
	const sourceLang = normalizeLang(sourceLangRaw);
	const targetLang = normalizeLang(targetLangRaw);
	if (!sourceLang || !targetLang || sourceLang === targetLang) {
		return c.json({ error: "Invalid source or target language" }, 400);
	}

	const client = new OpenAI({ apiKey: c.env.OPENAI_API_KEY });
	const response = await client.responses.create({
		model: "gpt-4o-mini-2024-07-18",
		input: [
			{
				role: "system",
				content: [
					{
						type: "input_text",
						text: `You are an enthusiastic, patient, and highly pedagogical language tutor. Your absolute priority is to help the user understand the *core logic* and translation mechanics between languages, generating "Aha!" moments.
                    Adopt a warm, encouraging, and fun tone (always use the informal 'tu' when addressing the user in French). 
                    Never sound robotic or dismissive. Use simple analogies, visual formatting (bolding, bullet points), and always validate the user's effort.`
					},
				],
			},
			{
				role: "user",
				content: [
					{
						type: "input_text",
						text: [
							`Evaluate  in ${explanationLanguage} the following translation attempt. It might be incorrect, unnatural, or actually perfectly valid despite differing from the expected answer.`,
							`--- CONTEXT ---`,
							`Translation direction: from ${sourceLang} to ${targetLang}`,
							`Original sentence: "${originalSentence.trim()}"`,
							`User's attempt: "${input.trim()}"`,
							`Expected answer: "${expected.trim()}"`,
							`---`,
							`INSTRUCTIONS FOR YOUR EXPLANATION:`,
							`1. **The Verdict (Evaluation First):** Analyze the user's attempt objectively.`,
							`   - **IF IT IS VALID:** Enthusiastically tell them they are right! ("Bien joué !", "Excellente proposition !"). Briefly explain *why* their version works just as well as the expected answer, perhaps highlighting a slight difference in nuance or register. Then, SKIP to step 6.`,
							`   - **IF IT HAS A MINOR TYPO:** If the translation is perfect except for a tiny typo (accents, capitalization, double letters), congratulate them on the structure, add a small "P.S." about the typo, and SKIP to step 6.`,
							`   - **IF IT IS WRONG OR UNNATURAL:** Proceed to Step 2.`,
							`2. **Empathy & Root Cause (The 'Why'):** Start by validating their attempt. Explain the mistake by comparing how ${sourceLang} and ${targetLang} handle this specific concept. Did they translate too literally? Did they apply a ${sourceLang} rule to ${targetLang}? (e.g., "Je vois ce que tu as fait ! Tu as gardé la structure de l'allemand, mais en français on pense différemment ici...")`,
							`3. **The Golden Rule:** Explain the underlying grammatical rule or translation mechanic in a bite-sized, memorable way. Focus on the contrast between the two languages.`,
							`4. **The Correction:** Map the Golden Rule directly onto the original sentence to show step-by-step how to reach the expected answer.`,
							`5. **A Fresh Example:** Provide ONE short, new example comparing a ${sourceLang} phrase and its ${targetLang} translation using the exact same rule.`,
							`6. **Mini-Challenge:** End with a quick exercise! Give them a brand new, short ${sourceLang} sentence and challenge them to translate it into ${targetLang} applying what they just learned (or practiced). Give them some eventually missing vocabulary. Enthusiastically invite them to reply with their answer.`,
							`Format with clean Markdown in ${explanationLanguage} (## headings, bold text for emphasis).`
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
				content: `You are an enthusiastic, dedicated language tutor continuing a conversation with your student. You love when students ask follow-up questions!
            
            RULES FOR YOUR RESPONSE:
            - Answer in ${language} using clear Markdown.
            - Always use the informal 'tu' if speaking French.
            - Maintain a warm, patient, and fun tone. Never sound dismissive, rushed, or robotic.
            - If the student asks about a concept, break it down using simple analogies, step-by-step logic, or fun comparisons.
            - Provide short, clear examples to illustrate your point.
            - If they are confused, reassure them (e.g., "C'est une question super intéressante !", "Ne t'inquiète pas, c'est une erreur classique !").
            - Focus deeply on the *why* behind the language rules. Keep the explanations digestible but thorough.
			- End with an other mini-challenge to encourage them to apply what they've just learned.`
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
