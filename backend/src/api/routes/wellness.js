import { Hono } from "hono";
import { deriveScheduleOptions } from "../../logic/wellness/wellnessAdapter.js";
import { readJson } from "../http.js";

/**
 * Wellness check-in endpoints.
 */
export function wellnessRoutes() {
    const routes = new Hono();

    // Preview how a check-in will shape today's plan, before planning.
    // body: { checkIn: WellnessCheckIn | null, availableMinutes? }
    routes.post("/options", async c => {
        const body = await readJson(c);
        const defaults = body.availableMinutes === undefined
            ? {}
            : { availableMinutes: body.availableMinutes };

        return c.json(deriveScheduleOptions(body.checkIn ?? null, defaults));
    });

    return routes;
}
