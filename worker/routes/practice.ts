import { Hono } from "hono";
import { eq, sql } from "drizzle-orm";
import { createDb } from "../db";
import { practiceAttempts, practiceStats, streaks, words } from "../db/schema";
import type { AppBindings } from "../types";

export const practiceRoutes = new Hono<AppBindings>();

const toDateKey = (date: Date) => {
	const year = date.getUTCFullYear();
	const month = String(date.getUTCMonth() + 1).padStart(2, "0");
	const day = String(date.getUTCDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
};

const getYesterdayKey = (date: Date) => {
	const yesterday = new Date(date);
	yesterday.setUTCDate(date.getUTCDate() - 1);
	return toDateKey(yesterday);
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
	hint2Used: boolean
) => {
	const hintMalus = getHintMalus(hint1Used, hint2Used);

	if (currentScore <= 10) {
		if (!isCorrect) {
			return 50;
		}
		return hintMalus > 0 ? hintMalus : 0;
	}

	const transformed = isCorrect ? Math.floor(currentScore / 2) : currentScore * 2;
	return hintMalus > 0 ? transformed + hintMalus : transformed;
};

practiceRoutes.post("/practice/attempt", async (c) => {
	const user = c.get("user");
	const body = await c.req.json().catch(() => null);
	if (!body) {
		return c.json({ error: "Invalid JSON" }, 400);
	}

	const { word_id, direction, is_correct, answered_text, response_time_ms, hint_1_used, hint_2_used, typo_used } = body as Record<
		string,
		unknown
	>;
	const hint1Used = hint_1_used === true;
	const hint2Used = hint_2_used === true;
	const typoUsed = typo_used === true;
	const effectiveHint2Used = hint2Used || typoUsed;
	const wordId = Number(word_id);
	if (!Number.isFinite(wordId)) {
		return c.json({ error: "Invalid word id" }, 400);
	}
	if (direction !== "de->fr" && direction !== "fr->de") {
		return c.json({ error: "Invalid direction" }, 400);
	}
	if (typeof is_correct !== "boolean") {
		return c.json({ error: "is_correct must be boolean" }, 400);
	}

	const db = createDb(c.env.DB);
	const [word] = await db
		.select({ id: words.id })
		.from(words)
		.where(eq(words.id, wordId))
		.limit(1);
	if (!word) {
		return c.json({ error: "Word not found" }, 404);
	}

	const now = Date.now();
	const [existingDirectionStats] = await db
		.select({ memoryScore: practiceStats.memoryScore })
		.from(practiceStats)
		.where(sql`${practiceStats.userId} = ${user.id} and ${practiceStats.wordId} = ${wordId} and ${practiceStats.direction} = ${direction}`)
		.limit(1);
	const previousMemoryScore = existingDirectionStats?.memoryScore ?? 0;
	const nextMemoryScore = getNextMemoryScore(previousMemoryScore, is_correct, hint1Used, effectiveHint2Used);

	await db.insert(practiceAttempts).values({
		userId: user.id,
		wordId,
		direction,
		isCorrect: is_correct ? 1 : 0,
		answeredText:
			typeof answered_text === "string" && answered_text.trim().length > 0 ? answered_text.trim() : null,
		responseTimeMs: Number.isFinite(Number(response_time_ms)) ? Number(response_time_ms) : null,
		createdAt: now,
	});

	await db
		.insert(practiceStats)
		.values({
			userId: user.id,
			wordId,
			direction,
			attemptsTotal: 1,
			correctTotal: is_correct ? 1 : 0,
			memoryScore: nextMemoryScore,
			lastAttemptAt: now,
			lastResult: is_correct ? 1 : 0,
		})
		.onConflictDoUpdate({
			target: [practiceStats.userId, practiceStats.wordId, practiceStats.direction],
			set: {
				attemptsTotal: sql`${practiceStats.attemptsTotal} + 1`,
				correctTotal: sql`${practiceStats.correctTotal} + ${is_correct ? 1 : 0}`,
				memoryScore: nextMemoryScore,
				lastAttemptAt: now,
				lastResult: is_correct ? 1 : 0,
			},
		});

	const perDirectionRows = await db
		.select({
			direction: practiceStats.direction,
			attempts: practiceStats.attemptsTotal,
			correct: practiceStats.correctTotal,
			memoryScore: practiceStats.memoryScore,
		})
		.from(practiceStats)
		.where(sql`${practiceStats.userId} = ${user.id} and ${practiceStats.wordId} = ${wordId}`);

	const deToFr = perDirectionRows.find((row) => row.direction === "de->fr");
	const frToDe = perDirectionRows.find((row) => row.direction === "fr->de");
	const responsePayload = {
		direction,
		nextMemoryScore,
		hintMalus: getHintMalus(hint1Used, effectiveHint2Used),
		wordStats: {
			deToFrAttempts: deToFr?.attempts ?? 0,
			deToFrCorrect: deToFr?.correct ?? 0,
			deToFrMemoryScore: deToFr?.memoryScore ?? 0,
			frToDeAttempts: frToDe?.attempts ?? 0,
			frToDeCorrect: frToDe?.correct ?? 0,
			frToDeMemoryScore: frToDe?.memoryScore ?? 0,
		},
	};

	const todayKey = toDateKey(new Date());
	const [currentStreak] = await db
		.select()
		.from(streaks)
		.where(eq(streaks.userId, user.id))
		.limit(1);

	if (!currentStreak) {
		await db.insert(streaks).values({
			userId: user.id,
			streakCurrent: 1,
			streakBest: 1,
			lastPracticeDate: todayKey,
		});
		return c.json({ ok: true, ...responsePayload });
	}

	if (currentStreak.lastPracticeDate === todayKey) {
		return c.json({ ok: true, ...responsePayload });
	}

	const yesterdayKey = getYesterdayKey(new Date());
	const nextStreak = currentStreak.lastPracticeDate === yesterdayKey ? currentStreak.streakCurrent + 1 : 1;
	const nextBest = Math.max(currentStreak.streakBest, nextStreak);

	await db
		.update(streaks)
		.set({
			streakCurrent: nextStreak,
			streakBest: nextBest,
			lastPracticeDate: todayKey,
		})
		.where(eq(streaks.userId, user.id));

	return c.json({ ok: true, ...responsePayload });
});
