
import { generateStudyPlan } from "./scheduler.js";

/**
 * Study Scenario Simulator.
 *
 * Runs the scheduler for a baseline input and up to MAX_SCENARIOS
 * variations, then reports how each variation changes the plan.
 *
 * scenario: { name, availableMinutes?, energyLevel?, crammingMode?,
 *             includeBreaks?, sessionLength?, breakDuration?,
 *             examShiftDays?,      // negative = exam moved closer
 *             examShiftSubjectId? } // shift only this subject's exam
 *
 * returns: { baseline, scenarios: [{ name, changes, summary,
 *            topicMinutes, droppedTopics, addedTopics,
 *            studyMinutesDelta, insights, error? }] }
 */
export const MAX_SCENARIOS = 5;

const SCENARIO_FIELDS = [
    "availableMinutes",
    "energyLevel",
    "crammingMode",
    "includeBreaks",
    "sessionLength",
    "breakDuration"
];

export function simulateScenarios(baseInput, scenarios) {
    // Step 1: Validate input.
    if (!Array.isArray(scenarios) || scenarios.length === 0) {
        throw new Error("At least one scenario is required.");
    }

    if (scenarios.length > MAX_SCENARIOS) {
        throw new Error(`No more than ${MAX_SCENARIOS} scenarios can be compared at once.`);
    }

    // Step 2: Baseline plan. Errors here are input errors and are thrown.
    const baselinePlan = generateStudyPlan(baseInput);
    const baseline = describePlan("Current plan", baselinePlan);

    // Step 3: Each scenario. Errors are reported per scenario so one
    // impossible scenario does not hide the others.
    const results = scenarios.map((scenario, index) => {
        const name = typeof scenario?.name === "string" && scenario.name.trim()
            ? scenario.name.trim().slice(0, 80)
            : `Scenario ${index + 1}`;

        try {
            const { input, changes } = applyScenario(baseInput, scenario);
            const plan = describePlan(name, generateStudyPlan(input));

            return {
                ...plan,
                changes,
                ...compareToBaseline(baseline, plan)
            };
        } catch (error) {
            return { name, error: error.message };
        }
    });

    return { baseline, scenarios: results };
}

export function applyScenario(baseInput, scenario) {
    if (!scenario || typeof scenario !== "object") {
        throw new Error("Each scenario must be an object.");
    }

    const input = { ...baseInput };
    const changes = [];

    SCENARIO_FIELDS.forEach(field => {
        if (scenario[field] !== undefined && scenario[field] !== baseInput[field]) {
            input[field] = scenario[field];
            changes.push(`${field}: ${baseInput[field] ?? "default"} → ${scenario[field]}`);
        }
    });

    if (scenario.examShiftDays !== undefined) {
        const shift = scenario.examShiftDays;

        if (!Number.isInteger(shift)) {
            throw new Error("examShiftDays must be a whole number.");
        }

        // Optionally shift only one subject's exam.
        const subjectId = scenario.examShiftSubjectId;

        input.topics = baseInput.topics.map(topic => ({
            ...topic,
            daysUntilExam:
                topic.daysUntilExam == null ||
                (subjectId && topic.subjectId !== subjectId)
                    ? topic.daysUntilExam
                    : Math.max(0, topic.daysUntilExam + shift)
        }));

        const which = subjectId ? `${subjectId} exam` : "exam";

        changes.push(
            shift < 0
                ? `${which} moved ${-shift} day(s) earlier`
                : `${which} moved ${shift} day(s) later`
        );
    }

    return { input, changes };
}

function describePlan(name, plan) {
    const minutesByTopic = new Map();

    plan.sessions
        .filter(session => session.type === "study")
        .forEach(session => {
            minutesByTopic.set(
                session.topicId,
                (minutesByTopic.get(session.topicId) ?? 0) + session.durationMinutes
            );
        });

    return {
        name,
        summary: plan.summary,
        topicMinutes: plan.rankedTopics.map((topic, index) => ({
            topicId: topic.topicId,
            topicName: topic.topicName,
            rank: index + 1,
            minutes: minutesByTopic.get(topic.topicId) ?? 0
        })),
        sessions: plan.sessions
    };
}

function compareToBaseline(baseline, plan) {
    const baseMinutes = new Map(
        baseline.topicMinutes.map(topic => [topic.topicId, topic.minutes])
    );

    const topicMinutes = plan.topicMinutes.map(topic => ({
        ...topic,
        deltaMinutes: topic.minutes - (baseMinutes.get(topic.topicId) ?? 0)
    }));

    const droppedTopics = topicMinutes
        .filter(topic => topic.minutes === 0 && (baseMinutes.get(topic.topicId) ?? 0) > 0)
        .map(topic => topic.topicName);

    const addedTopics = topicMinutes
        .filter(topic => topic.minutes > 0 && (baseMinutes.get(topic.topicId) ?? 0) === 0)
        .map(topic => topic.topicName);

    const studyMinutesDelta =
        plan.summary.totalStudyMinutes - baseline.summary.totalStudyMinutes;

    const insights = [];

    if (studyMinutesDelta !== 0) {
        insights.push(
            `${Math.abs(studyMinutesDelta)} ${studyMinutesDelta > 0 ? "more" : "fewer"} minutes of study than the current plan.`
        );
    }

    if (plan.summary.crammingMode !== baseline.summary.crammingMode) {
        insights.push(
            plan.summary.crammingMode
                ? "Cramming Mode switches on: shorter, more focused blocks."
                : "Cramming Mode switches off: normal-length blocks."
        );
    }

    if (droppedTopics.length) {
        insights.push(`Not enough time for: ${droppedTopics.join(", ")}.`);
    }

    if (addedTopics.length) {
        insights.push(`Now also covers: ${addedTopics.join(", ")}.`);
    }

    const biggestLoss = [...topicMinutes].sort((a, b) => a.deltaMinutes - b.deltaMinutes)[0];

    if (biggestLoss && biggestLoss.deltaMinutes < 0 && !droppedTopics.includes(biggestLoss.topicName)) {
        insights.push(`${biggestLoss.topicName} loses the most time (${biggestLoss.deltaMinutes} min).`);
    }

    if (!insights.length) {
        insights.push("No meaningful change from the current plan.");
    }

    return {
        topicMinutes,
        droppedTopics,
        addedTopics,
        studyMinutesDelta,
        insights
    };
}

export default { simulateScenarios, applyScenario, MAX_SCENARIOS };
