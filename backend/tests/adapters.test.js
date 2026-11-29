import test from "node:test";
import assert from "node:assert/strict";

import { buildSchedulerTopics } from "../src/logic/integration/performanceAdapter.js";
import { deriveScheduleOptions } from "../src/logic/wellness/wellnessAdapter.js";
import { SCHEDULER_CONFIG } from "../src/logic/scheduler/schedulerConfig.js";
import { TODAY, subjects, topics, performances } from "./fixtures/appData.js";

// ---- Quiz performance → scheduler topics ----

test("maps app topics and quiz performance to scheduler topics", () => {
    const { schedulerTopics, excludedTopics } = buildSchedulerTopics({
        subjects, topics, performances, options: { today: TODAY }
    });

    assert.equal(excludedTopics.length, 0);
    const thermo = schedulerTopics.find(t => t.id === "t-thermo");

    assert.equal(thermo.accuracy, 40);
    assert.equal(thermo.total, 1);
    assert.equal(thermo.difficulty, 5);
    assert.equal(thermo.daysUntilExam, 4);
    assert.equal(thermo.confidenceGap, 35);
    assert.equal(thermo.subjectId, "s-phys");
});

test("unassessed topics are neutral accuracy with zero attempts", () => {
    const { schedulerTopics } = buildSchedulerTopics({
        subjects, topics, performances, options: { today: TODAY }
    });
    const integrals = schedulerTopics.find(t => t.id === "t-int");

    assert.equal(integrals.assessed, false);
    assert.equal(integrals.total, 0);
    assert.equal(integrals.confidenceGap, null);
});

test("blends latest and average accuracy", () => {
    const { schedulerTopics } = buildSchedulerTopics({
        subjects, topics, performances, options: { today: TODAY }
    });

    // 0.7 × 85 + 0.3 × 80 = 83.5 → 84
    assert.equal(schedulerTopics.find(t => t.id === "t-kin").accuracy, 84);
});

test("target exam date wins when it is earlier than the subject exam", () => {
    const { schedulerTopics } = buildSchedulerTopics({
        subjects, topics, performances,
        options: { today: TODAY, targetExamDate: "2026-11-29" }
    });

    assert.ok(schedulerTopics.every(t => t.daysUntilExam === 2));
});

test("topics whose exam has passed, or with no subject, are excluded with a reason", () => {
    const { schedulerTopics, excludedTopics } = buildSchedulerTopics({
        subjects: [{ ...subjects[0], examDate: "2026-11-01" }, subjects[1]],
        topics: [...topics, { id: "t-orphan", subjectId: "nope", title: "Orphan" }],
        performances,
        options: { today: TODAY }
    });

    assert.deepEqual(
        excludedTopics.map(t => t.topicId).sort(),
        ["t-kin", "t-orphan", "t-thermo"]
    );
    assert.equal(schedulerTopics.length, 2);
});

test("topics of archived subjects are excluded", () => {
    const { schedulerTopics, excludedTopics } = buildSchedulerTopics({
        subjects: [{ ...subjects[0], archivedAt: "2026-11-20T10:00:00Z" }, subjects[1]],
        topics, performances, options: { today: TODAY }
    });

    assert.ok(schedulerTopics.every(t => t.subjectId === "s-calc"));
    assert.ok(excludedTopics.every(t => t.reason === "Subject is archived."));
    assert.equal(excludedTopics.length, 2);
});

test("rejects malformed and impossible dates", () => {
    assert.throws(
        () => buildSchedulerTopics({ subjects: [{ ...subjects[0], examDate: "01/12/2026" }], topics, options: { today: TODAY } }),
        /YYYY-MM-DD/
    );
    assert.throws(
        () => buildSchedulerTopics({ subjects: [{ ...subjects[0], examDate: "2026-02-30" }], topics, options: { today: TODAY } }),
        /real calendar date/
    );
});

test("rejects more topics than the limit", () => {
    const many = Array.from({ length: 101 }, (_, i) => ({ id: `t${i}`, subjectId: "s-phys", title: `T${i}` }));
    assert.throws(
        () => buildSchedulerTopics({ subjects, topics: many, options: { today: TODAY } }),
        /No more than 100 topics/
    );
});

// ---- Wellness check-in → scheduler settings ----

test("skipped check-in gives neutral defaults", () => {
    const options = deriveScheduleOptions({ isOptionalSkipped: true }, { availableMinutes: 90 });

    assert.equal(options.energyLevel, "moderate");
    assert.equal(options.availableMinutes, 90);
    assert.equal(options.sessionLength, undefined);
});

test("low energy reduces workload, caps block length and lengthens breaks", () => {
    const options = deriveScheduleOptions({
        energyLevel: "low",
        preferredIntensity: "focused",
        availableMinutesToday: 120,
        preferredBlockMinutes: 45,
        breakMinutesPerBlock: 5
    });

    assert.equal(options.availableMinutes, 90);
    assert.equal(options.sessionLength, SCHEDULER_CONFIG.wellness.maxSessionLengthByEnergy.low);
    assert.equal(options.breakDuration, SCHEDULER_CONFIG.wellness.recommendedBreakDuration);
    assert.ok(options.adjustments.length >= 3);
});

test("daily study time is capped for safety", () => {
    const options = deriveScheduleOptions({ energyLevel: "high", availableMinutesToday: 600 });
    assert.equal(options.availableMinutes, SCHEDULER_CONFIG.wellness.maxDailyStudyMinutes);
});

test("intensity scales the default block length", () => {
    const light = deriveScheduleOptions({ energyLevel: "moderate", preferredIntensity: "light" });
    const focused = deriveScheduleOptions({ energyLevel: "moderate", preferredIntensity: "focused" });

    assert.ok(light.sessionLength < focused.sessionLength);
});

test("rejects invalid check-in values", () => {
    assert.throws(() => deriveScheduleOptions({ energyLevel: "sleepy" }), /Energy level/);
    assert.throws(() => deriveScheduleOptions({ preferredIntensity: "max" }), /intensity/);
    assert.throws(() => deriveScheduleOptions({ availableMinutesToday: 0 }), /Available minutes/);
});
