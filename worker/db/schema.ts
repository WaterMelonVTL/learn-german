import { integer, sqliteTable, text, uniqueIndex, index } from "drizzle-orm/sqlite-core";

export const users = sqliteTable(
	"users",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		email: text("email").notNull(),
		username: text("username").notNull(),
		passwordHash: text("password_hash").notNull(),
		createdAt: integer("created_at").notNull(),
	},
	(table) => {
		return {
			emailUnique: uniqueIndex("users_email_unique").on(table.email),
			usernameUnique: uniqueIndex("users_username_unique").on(table.username),
		};
	}
);

export const words = sqliteTable(
	"words",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		ownerId: integer("owner_id"),
		german: text("german").notNull(),
		french: text("french").notNull(),
		category: text("category"),
		gender: text("gender"),
		tags: text("tags"),
		metadata: text("metadata"),
		createdAt: integer("created_at").notNull(),
	},
	(table) => {
		return {
			ownerIndex: index("words_owner_id_idx").on(table.ownerId),
		};
	}
);

export const practiceStats = sqliteTable(
	"practice_stats",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		userId: integer("user_id").notNull(),
		wordId: integer("word_id").notNull(),
		direction: text("direction").notNull(),
		attemptsTotal: integer("attempts_total").notNull().default(0),
		correctTotal: integer("correct_total").notNull().default(0),
		memoryScore: integer("memory_score").notNull().default(0),
		lastAttemptAt: integer("last_attempt_at"),
		lastResult: integer("last_result"),
	},
	(table) => {
		return {
			userWordDirUnique: uniqueIndex("practice_stats_user_word_dir_unique").on(
				table.userId,
				table.wordId,
				table.direction
			),
			userIndex: index("practice_stats_user_idx").on(table.userId),
			wordIndex: index("practice_stats_word_idx").on(table.wordId),
		};
	}
);

export const practiceAttempts = sqliteTable(
	"practice_attempts",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		userId: integer("user_id").notNull(),
		wordId: integer("word_id").notNull(),
		direction: text("direction").notNull(),
		isCorrect: integer("is_correct").notNull(),
		answeredText: text("answered_text"),
		responseTimeMs: integer("response_time_ms"),
		createdAt: integer("created_at").notNull(),
	},
	(table) => {
		return {
			userIndex: index("practice_attempts_user_idx").on(table.userId),
			createdAtIndex: index("practice_attempts_created_at_idx").on(table.createdAt),
		};
	}
);

export const streaks = sqliteTable(
	"streaks",
	{
		userId: integer("user_id").primaryKey(),
		streakCurrent: integer("streak_current").notNull().default(0),
		streakBest: integer("streak_best").notNull().default(0),
		lastPracticeDate: text("last_practice_date"),
	}
);
