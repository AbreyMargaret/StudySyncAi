/**
 * Shared HTTP helpers for the Hono API.
 *
 * Convention: the logic modules throw a plain `Error` with a message
 * meant for the user when the input is invalid. Those become 400s.
 * Anything else (TypeError, ReferenceError, ...) is a bug → 500 with a
 * generic message; the details are only logged on the server.
 */

export class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

export async function readJson(c) {
    let body;

    try {
        body = await c.req.json();
    } catch {
        throw new HttpError(400, "Request body must be valid JSON.");
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw new HttpError(400, "Request body must be a JSON object.");
    }

    return body;
}

export function handleError(err, c) {
    if (err instanceof HttpError) {
        return c.json({ error: err.message }, err.status);
    }

    // Hono's own HTTP errors (e.g. body limit) carry a status.
    if (typeof err?.getResponse === "function") {
        return err.getResponse();
    }

    if (err?.constructor === Error) {
        return c.json({ error: err.message }, 400);
    }

    console.error("Unexpected API error:", err);
    return c.json({ error: "Something went wrong on the server." }, 500);
}
