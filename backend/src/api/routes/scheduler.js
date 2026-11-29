import { Hono } from "hono";
import {
    createStudyPlan,
    rescueStudyPlan,
    simulateStudyPlans
} from "../../logic/integration/planService.js";
import { readJson } from "../http.js";

/**
 * Adaptive Scheduling, Cramming Mode, Study Rescue and Scenario
 * Simulator endpoints. Request/response shapes are documented in
 * docs/scheduler-integration-contract.md.
 */
export function schedulerRoutes() {
    const routes = new Hono();

    routes.get("/health", c => c.json({ status: "ok", module: "scheduler" }));

    routes.post("/plan", async c => {
        const body = await readJson(c);
        return c.json(createStudyPlan(body));
    });

    routes.post("/rescue", async c => {
        const body = await readJson(c);
        return c.json(rescueStudyPlan(body));
    });

    routes.post("/simulate", async c => {
        const body = await readJson(c);
        return c.json(simulateStudyPlans(body));
    });

    return routes;
}
