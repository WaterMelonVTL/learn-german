import { Hono } from "hono";
import type { AppBindings } from "../types";
import { authRoutes } from "./auth";
import { aiRoutes } from "./ai";
import { wordsRoutes } from "./words";
import { practiceRoutes } from "./practice";
import { statsRoutes } from "./stats";
import { authMiddleware } from "../middleware/auth";

export const apiRoutes = new Hono<AppBindings>();

apiRoutes.route("/", authRoutes);

apiRoutes.use("/*", authMiddleware);
apiRoutes.route("/", aiRoutes);
apiRoutes.route("/", wordsRoutes);
apiRoutes.route("/", practiceRoutes);
apiRoutes.route("/", statsRoutes);
