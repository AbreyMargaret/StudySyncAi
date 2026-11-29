import test from "node:test";
import assert from "node:assert/strict";

import {
    createStudyPlan,
    rescueStudyPlan,
    simulateStudyPlans
} from "../src/logic/integration/planService.js";
import { fixedDeps, planRequest } from "./fixtures/appData.js";

const STUDY_TASK_KEYS = [
    "id", "subjectId", "topicId", "title", "description", "taskType",
    "startTimeLabel", "durationMinutes", "originalDurationMinutes",
    "priorityScore", "status", "explanationFactors"
];

// ---- Plan ----

test("createStudyPlan returns an app-shaped StudyPlan", () => {
    const { plan, decisions } = createStudyPlan(planRequest(), fixedDeps());

    assert.equal(plan.studentId, "stu-demo");
    assert.equal(plan.generatedAt, "2026-11-27T10:00:00.000Z");
    assert.equal(plan.rescueApplied, false);
    assert.ok(plan.tasks.length > 0);

    const firstStudy = plan.tasks.find(t => t.taskType === "study");
    STUDY_TASK_KEYS.forEach(key => assert.ok(key in firstStudy, `missing ${key}`));
    assert.ok(firstStudy.explanationFactors.length > 0);
    assert.equal(decisions.length, 4);
});

test("tasks are timed back to back from the start time", () => {
    const { plan } = createStudyPlan(planRequest({ startTime: "18:00" }), fixedDeps());

    assert.equal(plan.tasks[0].startTimeLabel, "18:00");

    let minutes = 18 * 60;
    plan.tasks.forEach(task => {
        const [h, m] = task.startTimeLabel.split(":").map(Number);
        assert.equal(h * 60 + m, minutes);
        minutes += task.durationMinutes;
    });
});

test("weakest overconfident topic comes first and explains why", () => {
    const { plan, decisions } = createStudyPlan(planRequest(), fixedDeps());

    assert.equal(decisions[0].topicId, "t-thermo");
    const factors = plan.tasks[0].explanationFactors.map(f => f.factor);
    assert.ok(factors.some(f => f.startsWith("Confidence gap")));
    assert.ok(factors.some(f => f.startsWith("Quiz accuracy")));
});

test("explicit availableMinutes overrides the check-in but keeps wellness caps", () => {
    const { plan } = createStudyPlan(
        planRequest({ availableMinutes: 60, wellnessCheckIn: { energyLevel: "low" } }),
        fixedDeps()
    );

    assert.equal(plan.availableMinutes, 45);
    assert.equal(plan.energyLevelUsed, "low");
});

test("plan works without a wellness check-in", () => {
    const { plan } = createStudyPlan(
        planRequest({ wellnessCheckIn: undefined, availableMinutes: 90 }),
        fixedDeps()
    );

    assert.equal(plan.availableMinutes, 90);
    assert.ok(plan.allocatedStudyMinutes + plan.allocatedBreakMinutes <= 90);
});

test("missing student id and bad start time are rejected", () => {
    assert.throws(() => createStudyPlan(planRequest({ studentId: "" }), fixedDeps()), /studentId/);
    assert.throws(() => createStudyPlan(planRequest({ startTime: "25:00" }), fixedDeps()), /Start time/);
});

// ---- Rescue ----

test("rescue keeps completed work, re-plans the rest into the time left", () => {
    const deps = fixedDeps();
    const { plan } = createStudyPlan(planRequest(), deps);
    const studyTasks = plan.tasks.filter(t => t.taskType === "study");

    const { plan: rescued, summary } = rescueStudyPlan({
        plan,
        completedTaskIds: [studyTasks[0].id],
        missedTaskIds: [studyTasks[1].id],
        remainingMinutes: 50,
        startTime: "19:00"
    }, deps);

    assert.equal(rescued.rescueApplied, true);

    const scheduled = rescued.tasks.filter(t => t.status === "scheduled");
    const scheduledMinutes = scheduled.reduce((sum, t) => sum + t.durationMinutes, 0);
    assert.ok(scheduledMinutes <= 50);
    assert.equal(scheduled[0].startTimeLabel, "19:00");

    assert.equal(summary.find(s => s.taskId === studyTasks[0].id).action, "completed");
    assert.ok(summary.some(s => s.action === "deferred"));

    // The missed task is the highest priority outstanding work, so it is kept.
    assert.equal(summary.find(s => s.taskId === studyTasks[1].id).action, "retained");
});

test("rescue keeps everything when there is enough time", () => {
    const deps = fixedDeps();
    const { plan } = createStudyPlan(planRequest(), deps);

    const { summary } = rescueStudyPlan({ plan, remainingMinutes: 240 }, deps);
    assert.ok(summary.every(s => s.action === "retained"));
});

test("rescue rejects plans with nothing left to do", () => {
    const deps = fixedDeps();
    const { plan } = createStudyPlan(planRequest(), deps);
    const allIds = plan.tasks.filter(t => t.taskType === "study").map(t => t.id);

    assert.throws(
        () => rescueStudyPlan({ plan, completedTaskIds: allIds, remainingMinutes: 30 }, deps),
        /Nothing to rescue/
    );
});

test("rescue rounds fractional task lengths instead of rejecting them", () => {
    const deps = fixedDeps();
    const { plan } = createStudyPlan(planRequest(), deps);
    plan.tasks = plan.tasks.map(t => ({ ...t, durationMinutes: t.durationMinutes + 0.4, originalDurationMinutes: t.durationMinutes + 0.4 }));

    const { plan: rescued } = rescueStudyPlan({ plan, remainingMinutes: 60 }, deps);
    // Newly scheduled tasks are whole minutes; completed/deferred
    // tasks are echoed back unchanged.
    const scheduled = rescued.tasks.filter(t => t.status === "scheduled");
    assert.ok(scheduled.length > 0);
    assert.ok(scheduled.every(t => Number.isInteger(t.durationMinutes)));
});

test("rescue rejects oversized plans", () => {
    const task = { taskType: "study", durationMinutes: 10, priorityScore: 1, status: "scheduled" };
    const plan = { tasks: Array.from({ length: 201 }, (_, i) => ({ ...task, id: `x${i}` })) };

    assert.throws(() => rescueStudyPlan({ plan, remainingMinutes: 60 }, fixedDeps()), /at most 200 tasks/);
});

// ---- Simulator ----

test("simulator compares scenarios against the current plan", () => {
    const result = simulateStudyPlans(planRequest({
        scenarios: [
            { name: "Only 60 min", availableMinutes: 60 },
            { name: "Low energy", energyLevel: "low" },
            { name: "Calculus exam in 2 days", examShiftDays: -21, examShiftSubjectId: "s-calc" }
        ]
    }));

    const [short, low, closer] = result.scenarios;

    assert.ok(short.studyMinutesDelta < 0);
    assert.ok(low.changes.some(c => c.startsWith("energyLevel")));
    assert.ok(low.studyMinutesDelta < 0);

    const limits = closer.topicMinutes.find(t => t.topicId === "t-lim");
    const baseLimits = result.baseline.topicMinutes.find(t => t.topicId === "t-lim");
    assert.ok(limits.rank <= baseLimits.rank);

    result.scenarios.forEach(s => assert.ok(s.insights.length > 0));
});

test("simulator rejects too many or invalid scenarios", () => {
    assert.throws(
        () => simulateStudyPlans(planRequest({ scenarios: Array(6).fill({ availableMinutes: 60 }) })),
        /No more than 5/
    );
    assert.throws(
        () => simulateStudyPlans(planRequest({ scenarios: [{ energyLevel: "sleepy" }] })),
        /Energy level/
    );
});
