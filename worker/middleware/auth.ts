import { createMiddleware } from "hono/factory";
import { verifyToken } from "../utils/auth";
import type { AppBindings } from "../types";

export const authMiddleware = createMiddleware<AppBindings>(async (c, next) => {
	const authHeader = c.req.header("Authorization");
	if (!authHeader || !authHeader.startsWith("Bearer ")) {
		return c.json({ error: "Unauthorized" }, 401);
	}

	const token = authHeader.slice("Bearer ".length).trim();
	try {
		const payload = await verifyToken(c.env.JWT_SECRET, token);
		const userId = Number(payload.sub);
		if (!Number.isFinite(userId)) {
			return c.json({ error: "Unauthorized" }, 401);
		}
		c.set("user", {
			id: userId,
			email: typeof payload.email === "string" ? payload.email : "",
			username: typeof payload.username === "string" ? payload.username : "",
		});
		await next();
	} catch (error) {
		return c.json({ error: "Unauthorized" }, 401);
	}
});
