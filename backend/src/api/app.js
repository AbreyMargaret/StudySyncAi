import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { handleError } from "./http.js";
import { schedulerRoutes } from "./routes/scheduler.js";
import { wellnessRoutes } from "./routes/wellness.js";

const MAX_BODY_BYTES = 1024 * 1024;

/**
 * Builds the StudySync AI API (Cloudflare Workers + Hono).
 * Each module mounts its own router, so teammates can add theirs
 * (e.g. /api/quizzes, /api/library) without touching these.
 *
 * Env (wrangler.toml [vars]):
 *   ALLOWED_ORIGINS  comma-separated frontend origins; unset = any origin
 */
export function createApp() {
    const app = new Hono();

    app.use("/api/*", cors({
        origin: (origin, c) => {
            const allowed = (c.env?.ALLOWED_ORIGINS ?? "")
                .split(",")
                .map(value => value.trim())
                .filter(Boolean);

            if (allowed.length === 0) return "*";
            return allowed.includes(origin) ? origin : null;
        },
        allowMethods: ["GET", "POST", "OPTIONS"],
        allowHeaders: ["Content-Type"]
    }));

    app.use("/api/*", bodyLimit({
        maxSize: MAX_BODY_BYTES,
        onError: c => c.json({ error: "Request body is too large (max 1 MB)." }, 413)
    }));

    app.get("/api/health", c => c.json({ status: "ok", runtime: "hono" }));

    app.route("/api/scheduler", schedulerRoutes());
    app.route("/api/wellness", wellnessRoutes());

    app.notFound(c => c.json({ error: "Not found." }, 404));
    app.onError(handleError);

    return app;
}
