import { Hono } from "hono";
import { and, eq, gte, isNull, or, sql } from "drizzle-orm";
import { createDb } from "../db";
import { practiceAttempts, practiceStats, streaks, words } from "../db/schema";
import type { AppBindings } from "../types";

export const statsRoutes = new Hono<AppBindings>();

const startOfDayUtc = (date: Date) => {
	return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
};

const startOfWeekUtc = (date: Date) => {
	const day = date.getUTCDay();
	const diff = (day + 6) % 7;
	const weekStart = new Date(date);
	weekStart.setUTCDate(date.getUTCDate() - diff);
	return startOfDayUtc(weekStart);
};

const startOfMonthUtc = (date: Date) => {
	return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
};

const getAttemptsSummary = async (db: ReturnType<typeof createDb>, userId: number, since?: number) => {
	const conditions = [eq(practiceAttempts.userId, userId)];
	if (since !== undefined) {
		conditions.push(gte(practiceAttempts.createdAt, since));
	}
	const [row] = await db
		.select({
			attempts: sql<number>`coalesce(count(${practiceAttempts.id}), 0)`,
			correct: sql<number>`coalesce(sum(${practiceAttempts.isCorrect}), 0)`,
		})
		.from(practiceAttempts)
		.where(and(...conditions));

	return {
		attempts: row?.attempts ?? 0,
		correct: row?.correct ?? 0,
		accuracy: row && row.attempts > 0 ? row.correct / row.attempts : 0,
	};
};

statsRoutes.get("/stats/summary", async (c) => {
	const user = c.get("user");
	const db = createDb(c.env.DB);
	const now = new Date();

	const [today, week, month, allTime] = await Promise.all([
		getAttemptsSummary(db, user.id, startOfDayUtc(now).getTime()),
		getAttemptsSummary(db, user.id, startOfWeekUtc(now).getTime()),
		getAttemptsSummary(db, user.id, startOfMonthUtc(now).getTime()),
		getAttemptsSummary(db, user.id),
	]);

	const [wordCountRow] = await db
		.select({ count: sql<number>`coalesce(count(${words.id}), 0)` })
		.from(words)
		.where(or(isNull(words.ownerId), eq(words.ownerId, user.id)));

	const [streak] = await db
		.select({
			streakCurrent: streaks.streakCurrent,
			streakBest: streaks.streakBest,
			lastPracticeDate: streaks.lastPracticeDate,
		})
		.from(streaks)
		.where(eq(streaks.userId, user.id))
		.limit(1);

	const knownRows = await db
		.select({
			wordId: practiceStats.wordId,
			attempts: sql<number>`coalesce(sum(${practiceStats.attemptsTotal}), 0)`,
			correct: sql<number>`coalesce(sum(${practiceStats.correctTotal}), 0)`,
		})
		.from(practiceStats)
		.where(eq(practiceStats.userId, user.id))
		.groupBy(practiceStats.wordId);

	const knownWords = knownRows.filter((row) => row.attempts > 0 && row.correct / row.attempts >= 0.7).length;

	return c.json({
		attempts: {
			today,
			week,
			month,
			allTime,
		},
		streak: streak ?? { streakCurrent: 0, streakBest: 0, lastPracticeDate: null },
		totals: {
			words: wordCountRow?.count ?? 0,
			knownWords,
		},
	});
});

statsRoutes.get("/stats/words", async (c) => {
	const user = c.get("user");
	const db = createDb(c.env.DB);

	const rows = await db
		.select({
			wordId: practiceStats.wordId,
			direction: practiceStats.direction,
			attempts: practiceStats.attemptsTotal,
			correct: practiceStats.correctTotal,
			memoryScore: practiceStats.memoryScore,
			lastAttemptAt: practiceStats.lastAttemptAt,
			lastResult: practiceStats.lastResult,
		})
		.from(practiceStats)
		.where(eq(practiceStats.userId, user.id));

	const wordsMap = new Map<
		number,
		{
			attempts: number;
			correct: number;
			lastAttemptAt: number | null;
			lastResult: number | null;
			deToFrAttempts: number;
			deToFrCorrect: number;
			deToFrMemoryScore: number;
			frToDeAttempts: number;
			frToDeCorrect: number;
			frToDeMemoryScore: number;
		}
	>();

	for (const row of rows) {
		const existing = wordsMap.get(row.wordId) ?? {
			attempts: 0,
			correct: 0,
			lastAttemptAt: null,
			lastResult: null,
			deToFrAttempts: 0,
			deToFrCorrect: 0,
			deToFrMemoryScore: 0,
			frToDeAttempts: 0,
			frToDeCorrect: 0,
			frToDeMemoryScore: 0,
		};
		const currentLast = row.lastAttemptAt ?? null;
		const shouldReplaceLast =
			currentLast !== null && (existing.lastAttemptAt === null || currentLast > existing.lastAttemptAt);
		const byDirection = row.direction === "de->fr"
			? {
				deToFrAttempts: row.attempts ?? 0,
				deToFrCorrect: row.correct ?? 0,
				deToFrMemoryScore: row.memoryScore ?? 0,
			}
			: {
				frToDeAttempts: row.attempts ?? 0,
				frToDeCorrect: row.correct ?? 0,
				frToDeMemoryScore: row.memoryScore ?? 0,
			};
		wordsMap.set(row.wordId, {
			...existing,
			attempts: existing.attempts + (row.attempts ?? 0),
			correct: existing.correct + (row.correct ?? 0),
			lastAttemptAt: shouldReplaceLast ? currentLast : existing.lastAttemptAt,
			lastResult: shouldReplaceLast ? (row.lastResult ?? null) : existing.lastResult,
			...byDirection,
		});
	}

	const list = await db
		.select({
			id: words.id,
			german: words.german,
			french: words.french,
			category: words.category,
			gender: words.gender,
			tags: words.tags,
		})
		.from(words)
		.where(or(isNull(words.ownerId), eq(words.ownerId, user.id)))
		.orderBy(words.german);

	const response = list.map((word) => {
		const stats = wordsMap.get(word.id) ?? {
			attempts: 0,
			correct: 0,
			lastAttemptAt: null,
			lastResult: null,
			deToFrAttempts: 0,
			deToFrCorrect: 0,
			deToFrMemoryScore: 0,
			frToDeAttempts: 0,
			frToDeCorrect: 0,
			frToDeMemoryScore: 0,
		};
		const accuracy = stats.attempts > 0 ? stats.correct / stats.attempts : 0;
		const memoryScore = Math.max(stats.deToFrMemoryScore, stats.frToDeMemoryScore);
		return {
			...word,
			attempts: stats.attempts,
			correct: stats.correct,
			accuracy,
			memoryScore,
			deToFrAttempts: stats.deToFrAttempts,
			deToFrCorrect: stats.deToFrCorrect,
			deToFrMemoryScore: stats.deToFrMemoryScore,
			frToDeAttempts: stats.frToDeAttempts,
			frToDeCorrect: stats.frToDeCorrect,
			frToDeMemoryScore: stats.frToDeMemoryScore,
			lastAttemptAt: stats.lastAttemptAt,
			lastResult: stats.lastResult,
			known: accuracy >= 0.7 && stats.attempts > 0,
		};
	});

	return c.json({ words: response });
});

statsRoutes.get("/stats/today-words", async (c) => {
	const user = c.get("user");
	const db = createDb(c.env.DB);
	const startToday = startOfDayUtc(new Date()).getTime();

	const rows = await db
		.select({
			wordId: practiceAttempts.wordId,
			attempts: sql<number>`coalesce(count(${practiceAttempts.id}), 0)`,
			correct: sql<number>`coalesce(sum(${practiceAttempts.isCorrect}), 0)`,
		})
		.from(practiceAttempts)
		.where(and(eq(practiceAttempts.userId, user.id), gte(practiceAttempts.createdAt, startToday)))
		.groupBy(practiceAttempts.wordId);

	if (rows.length === 0) {
		return c.json({ words: [] });
	}

	const ids = rows.map((row) => row.wordId);
	const wordsRows = await db
		.select({
			id: words.id,
			german: words.german,
			french: words.french,
		})
		.from(words)
		.where(sql`${words.id} in (${sql.join(ids.map((id) => sql`${id}`), sql`, `)})`);

	const wordsMap = new Map(wordsRows.map((word) => [word.id, word]));
	const response = rows
		.map((row) => {
			const word = wordsMap.get(row.wordId);
			if (!word) {
				return null;
			}
			return {
				...word,
				attempts: row.attempts,
				correct: row.correct,
			};
		})
		.filter((row): row is NonNullable<typeof row> => row !== null);

	return c.json({ words: response });
});
