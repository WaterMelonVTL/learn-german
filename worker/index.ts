import { Hono } from "hono";
import { apiRoutes } from "./routes";

const app = new Hono();

app.route("/api", apiRoutes);

app.notFound((c) => {
	return c.json({ error: "Not found" }, 404);
});

app.onError((error, c) => {
	console.error(error);
	return c.json({ error: "Server error" }, 500);
});

export default app;
