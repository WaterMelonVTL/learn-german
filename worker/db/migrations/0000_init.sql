CREATE TABLE IF NOT EXISTS users (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	email TEXT NOT NULL,
	username TEXT NOT NULL,
	password_hash TEXT NOT NULL,
	created_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users(email);
CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users(username);

CREATE TABLE IF NOT EXISTS words (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	owner_id INTEGER,
	german TEXT NOT NULL,
	french TEXT NOT NULL,
	category TEXT,
	gender TEXT,
	tags TEXT,
	metadata TEXT,
	created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS words_owner_id_idx ON words(owner_id);

CREATE TABLE IF NOT EXISTS practice_stats (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	user_id INTEGER NOT NULL,
	word_id INTEGER NOT NULL,
	direction TEXT NOT NULL,
	attempts_total INTEGER NOT NULL DEFAULT 0,
	correct_total INTEGER NOT NULL DEFAULT 0,
	memory_score INTEGER NOT NULL DEFAULT 0,
	last_attempt_at INTEGER,
	last_result INTEGER
);

CREATE UNIQUE INDEX IF NOT EXISTS practice_stats_user_word_dir_unique
	ON practice_stats(user_id, word_id, direction);
CREATE INDEX IF NOT EXISTS practice_stats_user_idx ON practice_stats(user_id);
CREATE INDEX IF NOT EXISTS practice_stats_word_idx ON practice_stats(word_id);

CREATE TABLE IF NOT EXISTS practice_attempts (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	user_id INTEGER NOT NULL,
	word_id INTEGER NOT NULL,
	direction TEXT NOT NULL,
	is_correct INTEGER NOT NULL,
	answered_text TEXT,
	response_time_ms INTEGER,
	created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS practice_attempts_user_idx ON practice_attempts(user_id);
CREATE INDEX IF NOT EXISTS practice_attempts_created_at_idx ON practice_attempts(created_at);

CREATE TABLE IF NOT EXISTS streaks (
	user_id INTEGER PRIMARY KEY,
	streak_current INTEGER NOT NULL DEFAULT 0,
	streak_best INTEGER NOT NULL DEFAULT 0,
	last_practice_date TEXT
);
