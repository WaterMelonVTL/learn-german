import { Hono } from "hono";
import { and, eq, isNull, or } from "drizzle-orm";
import { createDb } from "../db";
import { words } from "../db/schema";
import { isNonEmptyString, parseTags, serializeJsonField } from "../utils/validation";
import type { AppBindings } from "../types";

export const wordsRoutes = new Hono<AppBindings>();

wordsRoutes.get("/words", async (c) => {
	const user = c.get("user");
	const db = createDb(c.env.DB);
	const list = await db
		.select()
		.from(words)
		.where(or(isNull(words.ownerId), eq(words.ownerId, user.id)))
		.orderBy(words.german);

	return c.json({ words: list });
});

wordsRoutes.post("/words", async (c) => {
	const user = c.get("user");
	const body = await c.req.json().catch(() => null);
	if (!body) {
		return c.json({ error: "Invalid JSON" }, 400);
	}

	const { german, french, category, gender, tags, metadata } = body as Record<string, unknown>;

	if (!isNonEmptyString(german) || !isNonEmptyString(french)) {
		return c.json({ error: "German and French are required" }, 400);
	}

	const db = createDb(c.env.DB);
	await db.insert(words).values({
		ownerId: user.id,
		german: german.trim(),
		french: french.trim(),
		category: isNonEmptyString(category) ? category.trim() : null,
		gender: isNonEmptyString(gender) ? gender.trim() : null,
		tags: JSON.stringify(parseTags(tags)),
		metadata: serializeJsonField(metadata),
		createdAt: Date.now(),
	});

	return c.json({ ok: true });
});

wordsRoutes.put("/words/:id", async (c) => {
	const user = c.get("user");
	const wordId = Number(c.req.param("id"));
	if (!Number.isFinite(wordId)) {
		return c.json({ error: "Invalid word id" }, 400);
	}

	const body = await c.req.json().catch(() => null);
	if (!body) {
		return c.json({ error: "Invalid JSON" }, 400);
	}

	const { german, french, category, gender, tags, metadata } = body as Record<string, unknown>;
	if (!isNonEmptyString(german) || !isNonEmptyString(french)) {
		return c.json({ error: "German and French are required" }, 400);
	}

	const db = createDb(c.env.DB);
	const [existing] = await db
		.select({ id: words.id })
		.from(words)
		.where(and(eq(words.id, wordId), eq(words.ownerId, user.id)))
		.limit(1);

	if (!existing) {
		return c.json({ error: "Word not found" }, 404);
	}

	await db
		.update(words)
		.set({
			german: german.trim(),
			french: french.trim(),
			category: isNonEmptyString(category) ? category.trim() : null,
			gender: isNonEmptyString(gender) ? gender.trim() : null,
			tags: JSON.stringify(parseTags(tags)),
			metadata: serializeJsonField(metadata),
		})
		.where(eq(words.id, wordId));

	return c.json({ ok: true });
});

wordsRoutes.delete("/words/:id", async (c) => {
	const user = c.get("user");
	const wordId = Number(c.req.param("id"));
	if (!Number.isFinite(wordId)) {
		return c.json({ error: "Invalid word id" }, 400);
	}

	const db = createDb(c.env.DB);
	const [existing] = await db
		.select({ id: words.id })
		.from(words)
		.where(and(eq(words.id, wordId), eq(words.ownerId, user.id)))
		.limit(1);

	if (!existing) {
		return c.json({ error: "Word not found" }, 404);
	}

	await db.delete(words).where(eq(words.id, wordId));
	return c.json({ ok: true });
});

wordsRoutes.post("/words/import", async (c) => {
	const user = c.get("user");
	const body = await c.req.json().catch(() => null);
	if (!body || !Array.isArray(body)) {
		return c.json({ error: "Expected an array of words" }, 400);
	}

	const now = Date.now();
	const values = body
		.map((item) => {
			if (!item || typeof item !== "object") {
				return null;
			}
			const record = item as Record<string, unknown>;
			if (!isNonEmptyString(record.german) || !isNonEmptyString(record.french)) {
				return null;
			}
			return {
				ownerId: user.id,
				german: record.german.trim(),
				french: record.french.trim(),
				category: isNonEmptyString(record.category) ? record.category.trim() : null,
				gender: isNonEmptyString(record.gender) ? record.gender.trim() : null,
				tags: JSON.stringify(parseTags(record.tags)),
				metadata: serializeJsonField(record.metadata),
				createdAt: now,
			};
		})
		.filter((value): value is NonNullable<typeof value> => value !== null);

	if (values.length === 0) {
		return c.json({ error: "No valid words to import" }, 400);
	}

	const db = createDb(c.env.DB);
	await db.insert(words).values(values);
	return c.json({ imported: values.length });
});
