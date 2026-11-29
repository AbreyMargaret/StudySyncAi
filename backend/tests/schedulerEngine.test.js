import test from "node:test";
import assert from "node:assert/strict";

import { generateStudyPlan } from "../src/logic/scheduler/scheduler.js";
import { calculateTopicPriority } from "../src/logic/scheduler/priorityCalculator.js";
import { SCHEDULER_CONFIG } from "../src/logic/scheduler/schedulerConfig.js";
import { engineTopics } from "./fixtures/appData.js";

const study = plan => plan.sessions.filter(s => s.type === "study");

test("plans never exceed the available time or the session limit", () => {
    for (const availableMinutes of [30, 45, 60, 90, 120, 200, 300]) {
        for (const energyLevel of ["low", "moderate", "high"]) {
            for (const crammingMode of [true, false]) {
                const plan = generateStudyPlan({
                    topics: engineTopics,
                    availableMinutes,
                    energyLevel,
                    crammingMode
                });

                assert.ok(plan.summary.totalMinutes <= availableMinutes);
                assert.ok(study(plan).every(s => s.durationMinutes <= plan.summary.sessionLength));
            }
        }
    }
});

test("no tiny study fragments are produced", () => {
    for (const availableMinutes of [40, 60, 75, 90, 120, 150, 240]) {
        for (const energyLevel of ["low", "moderate", "high"]) {
            const plan = generateStudyPlan({ topics: engineTopics, availableMinutes, energyLevel });

            assert.ok(
                study(plan).every(s => s.durationMinutes >= SCHEDULER_CONFIG.minimumSessionFragment),
                `tiny session at ${availableMinutes} min / ${energyLevel}`
            );
        }
    }
});

test("weakest, most urgent topic is ranked first", () => {
    const plan = generateStudyPlan({ topics: engineTopics, availableMinutes: 120 });
    assert.equal(plan.rankedTopics[0].topicId, "TOP002");
});

test("Cramming Mode switches on automatically within the activation window", () => {
    const close = generateStudyPlan({ topics: engineTopics, availableMinutes: 120 });
    assert.equal(close.summary.crammingMode, true);

    const far = generateStudyPlan({
        topics: engineTopics.map(t => ({ ...t, daysUntilExam: 30 })),
        availableMinutes: 120
    });
    assert.equal(far.summary.crammingMode, false);

    const forcedOff = generateStudyPlan({ topics: engineTopics, availableMinutes: 120, crammingMode: false });
    assert.equal(forcedOff.summary.crammingMode, false);
});

test("topics without an exam date do not trigger Cramming Mode", () => {
    const plan = generateStudyPlan({
        topics: engineTopics.map(t => ({ ...t, daysUntilExam: null })),
        availableMinutes: 120
    });
    assert.equal(plan.summary.crammingMode, false);
});

test("wellness overrides set block and break length", () => {
    const plan = generateStudyPlan({
        topics: engineTopics,
        availableMinutes: 120,
        crammingMode: false,
        sessionLength: 20,
        breakDuration: 8
    });

    assert.equal(plan.summary.sessionLength, 20);
    assert.ok(study(plan).every(s => s.durationMinutes <= 20));
    assert.ok(plan.sessions.filter(s => s.type === "break").every(s => s.durationMinutes >= 8));
});

test("Cramming Mode caps a longer wellness block", () => {
    const plan = generateStudyPlan({
        topics: engineTopics,
        availableMinutes: 120,
        crammingMode: true,
        sessionLength: 40
    });

    assert.equal(plan.summary.sessionLength, SCHEDULER_CONFIG.crammingMode.maxSessionLength);
});

test("low-priority topics are deferred when time is short", () => {
    const many = Array.from({ length: 12 }, (_, i) => ({
        id: `T${i}`,
        name: `Topic ${i}`,
        accuracy: i * 8,
        total: 2,
        difficulty: 3,
        daysUntilExam: 10
    }));

    const plan = generateStudyPlan({ topics: many, availableMinutes: 45 });

    assert.ok(plan.deferredTopics.length > 0);
    assert.ok(plan.allocatedTopics.every(t => t.allocatedMinutes >= SCHEDULER_CONFIG.minimumTopicMinutes));
    assert.equal(plan.deferredTopics.length + plan.allocatedTopics.length, many.length);
});

test("an overconfident topic gets higher priority than a calibrated one", () => {
    const base = { id: "A", name: "A", accuracy: 60, total: 3, difficulty: 3, daysUntilExam: 10 };

    const calibrated = calculateTopicPriority({ ...base, confidenceGap: 0 });
    const overconfident = calculateTopicPriority({ ...base, confidenceGap: 40 });
    const underconfident = calculateTopicPriority({ ...base, confidenceGap: -40 });

    assert.ok(overconfident.priorityScore > calibrated.priorityScore);
    assert.equal(underconfident.priorityScore, calibrated.priorityScore);
});

test("invalid input is rejected with a clear message", () => {
    assert.throws(() => generateStudyPlan({ topics: [], availableMinutes: 60 }), /At least one topic/);
    assert.throws(() => generateStudyPlan({ topics: engineTopics, availableMinutes: 0 }), /positive integer/);
    assert.throws(() => generateStudyPlan({ topics: engineTopics, availableMinutes: 60, energyLevel: "sleepy" }), /energy level/i);
    assert.throws(() => generateStudyPlan({ topics: engineTopics, availableMinutes: 60, sessionLength: -5 }), /Session length/);
    assert.throws(
        () => generateStudyPlan({ topics: [{ ...engineTopics[0], accuracy: 140 }], availableMinutes: 60 }),
        /Invalid topic/
    );
});
