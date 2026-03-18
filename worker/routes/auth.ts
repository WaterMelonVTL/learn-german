import { Hono } from "hono";
import { eq, or } from "drizzle-orm";
import { createDb } from "../db";
import { users } from "../db/schema";
import { hashPassword, signToken, verifyPassword } from "../utils/auth";
import { isNonEmptyString } from "../utils/validation";
import type { AppBindings, AuthUser } from "../types";

export const authRoutes = new Hono<AppBindings>();

const sanitizeUser = (user: { id: number; email: string; username: string }): AuthUser => {
	return {
		id: user.id,
		email: user.email,
		username: user.username,
	};
};

const getJwtSecret = (secret: string | undefined) => {
	if (!secret || secret.trim().length === 0) {
		return null;
	}
	return secret;
};

authRoutes.post("/register", async (c) => {
	const body = await c.req.json().catch(() => null);
	if (!body) {
		return c.json({ error: "Invalid JSON" }, 400);
	}

	const { email, username, password } = body as {
		email?: unknown;
		username?: unknown;
		password?: unknown;
	};

	if (!isNonEmptyString(email) || !isNonEmptyString(username) || !isNonEmptyString(password)) {
		return c.json({ error: "Email, username, and password are required" }, 400);
	}

	const db = createDb(c.env.DB);
	const existing = await db
		.select({ id: users.id })
		.from(users)
		.where(or(eq(users.email, email), eq(users.username, username)))
		.limit(1);

	if (existing.length > 0) {
		return c.json({ error: "Email or username already in use" }, 409);
	}

	const passwordHash = await hashPassword(password);
	const createdAt = Date.now();

	await db.insert(users).values({ email, username, passwordHash, createdAt });
	const [newUser] = await db
		.select({ id: users.id, email: users.email, username: users.username })
		.from(users)
		.where(eq(users.email, email))
		.limit(1);

	if (!newUser) {
		return c.json({ error: "User creation failed" }, 500);
	}

	const jwtSecret = getJwtSecret(c.env.JWT_SECRET);
	if (!jwtSecret) {
		return c.json({ error: "JWT secret is missing on the server" }, 500);
	}

	const token = await signToken(jwtSecret, sanitizeUser(newUser));
	return c.json({ user: sanitizeUser(newUser), token });
});

authRoutes.post("/login", async (c) => {
	const body = await c.req.json().catch(() => null);
	if (!body) {
		return c.json({ error: "Invalid JSON" }, 400);
	}

	const { identifier, email, username, password } = body as {
		identifier?: unknown;
		email?: unknown;
		username?: unknown;
		password?: unknown;
	};

	const loginIdentifier = isNonEmptyString(identifier)
		? identifier
		: isNonEmptyString(email)
		? email
		: isNonEmptyString(username)
		? username
		: null;

	if (!loginIdentifier || !isNonEmptyString(password)) {
		return c.json({ error: "Identifier and password are required" }, 400);
	}

	const db = createDb(c.env.DB);
	const [user] = await db
		.select({ id: users.id, email: users.email, username: users.username, passwordHash: users.passwordHash })
		.from(users)
		.where(or(eq(users.email, loginIdentifier), eq(users.username, loginIdentifier)))
		.limit(1);

	if (!user) {
		return c.json({ error: "Invalid credentials" }, 401);
	}

	const valid = await verifyPassword(password, user.passwordHash);
	if (!valid) {
		return c.json({ error: "Invalid credentials" }, 401);
	}

	const sanitized = sanitizeUser(user);
	const jwtSecret = getJwtSecret(c.env.JWT_SECRET);
	if (!jwtSecret) {
		return c.json({ error: "JWT secret is missing on the server" }, 500);
	}
	const token = await signToken(jwtSecret, sanitized);
	return c.json({ user: sanitized, token });
});
