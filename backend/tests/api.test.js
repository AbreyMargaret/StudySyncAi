import test from "node:test";
import assert from "node:assert/strict";

import { createApp } from "../src/api/app.js";
import { planRequest } from "./fixtures/appData.js";

const app = createApp();

const post = (path, body, env = {}) => app.request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
    body: typeof body === "string" ? body : JSON.stringify(body)
}, env);

test("GET /api/health", async () => {
    const res = await app.request("/api/health");
    assert.equal(res.status, 200);
    assert.equal((await res.json()).status, "ok");
});

test("POST /api/scheduler/plan returns a plan", async () => {
    const res = await post("/api/scheduler/plan", planRequest());
    assert.equal(res.status, 200);

    const body = await res.json();
    assert.ok(body.plan.tasks.length > 0);
    assert.ok(Array.isArray(body.decisions));
});

test("POST /api/scheduler/rescue round-trips a plan", async () => {
    const { plan } = await (await post("/api/scheduler/plan", planRequest())).json();
    const res = await post("/api/scheduler/rescue", { plan, remainingMinutes: 30 });

    assert.equal(res.status, 200);
    assert.equal((await res.json()).plan.rescueApplied, true);
});

test("POST /api/scheduler/simulate", async () => {
    const res = await post("/api/scheduler/simulate", planRequest({
        scenarios: [{ name: "Short day", availableMinutes: 45 }]
    }));

    assert.equal(res.status, 200);
    assert.equal((await res.json()).scenarios.length, 1);
});

test("POST /api/wellness/options", async () => {
    const res = await post("/api/wellness/options", { checkIn: { energyLevel: "low" }, availableMinutes: 100 });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).availableMinutes, 75);
});

test("invalid input returns 400 with the validation message", async () => {
    const res = await post("/api/scheduler/plan", planRequest({ studentId: "" }));
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /studentId/);
});

test("malformed JSON returns 400", async () => {
    const res = await post("/api/scheduler/plan", "{not json");
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /valid JSON/);
});

test("oversized body returns 413", async () => {
    const res = await post("/api/scheduler/plan", { padding: "x".repeat(1024 * 1024 + 10) });
    assert.equal(res.status, 413);
});

test("unknown route returns 404 JSON", async () => {
    const res = await app.request("/api/nope");
    assert.equal(res.status, 404);
});

test("CORS allows any origin by default and only listed origins when configured", async () => {
    const open = await post("/api/scheduler/plan", planRequest());
    assert.equal(open.headers.get("access-control-allow-origin"), "*");

    const locked = await post("/api/scheduler/plan", planRequest(), { ALLOWED_ORIGINS: "https://studysync.pages.dev" });
    assert.equal(locked.headers.get("access-control-allow-origin"), null);
});
