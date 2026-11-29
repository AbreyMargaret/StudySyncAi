
import { generateStudyPlan } from "../scheduler/scheduler.js";
import { rescueSchedule } from "../scheduler/rescue.js";
import { simulateScenarios } from "../scheduler/simulator.js";
import { summariseDecision } from "../scheduler/explainer.js";
import { deriveScheduleOptions } from "../wellness/wellnessAdapter.js";
import { buildSchedulerTopics } from "./performanceAdapter.js";
import {
    buildStudyPlan,
    sessionsToTasks,
    toDisplayPriority
} from "./planFormatter.js";

/**
 * Application-level entry points for the scheduler.
 * Inputs and outputs use the shared app types, so the API layer
 * (src/api) only has to parse JSON and call these.
 *
 * deps lets tests fix the clock and ids:
 *   { now: () => Date, newId: () => string }
 */
export const MAX_RESCUE_TASKS = 200;

const defaultDeps = {
    now: () => new Date(),
    newId: () => globalThis.crypto.randomUUID()
};

/**
 * Builds today's plan from library data, quiz performance and the
 * (optional) wellness check-in.
 *
 * request: { studentId, subjects, topics, performances, wellnessCheckIn?,
 *            availableMinutes?, targetExamDate?, crammingMode?,
 *            includeBreaks?, startTime?, today? }
 *
 * returns: { plan: StudyPlan, decisions, deferredTopics, excludedTopics,
 *            wellnessAdjustments }
 */
export function createStudyPlan(request, deps = defaultDeps) {
    const body = requireObject(request, "Plan request");
    const studentId = requireId(body.studentId, "studentId");

    // Step 1: Quiz performance → scheduler topics.
    const { schedulerTopics, excludedTopics } = resolveTopics(body);

    // Step 2: Wellness check-in → scheduler settings.
    const options = resolveWellness(body);

    // Step 3: Run the scheduler.
    const result = generateStudyPlan({
        topics: schedulerTopics,
        availableMinutes: options.availableMinutes,
        energyLevel: options.energyLevel,
        includeBreaks: body.includeBreaks ?? true,
        crammingMode: body.crammingMode,
        sessionLength: options.sessionLength,
        breakDuration: options.breakDuration
    });

    // Step 4: Format as the app's StudyPlan.
    const planId = `plan-${deps.newId()}`;
    const assessedById = new Map(
        schedulerTopics.map(topic => [topic.id, topic.assessed])
    );
    const rankedById = new Map(
        result.rankedTopics.map(topic => [topic.topicId, topic])
    );

    const tasks = sessionsToTasks(result.sessions, {
        idPrefix: planId,
        startTime: body.startTime ?? "09:00",
        rankedById,
        explanationContextFor: topicId => ({
            assessed: assessedById.get(topicId),
            crammingMode: result.summary.crammingMode
        })
    });

    const minutesById = new Map(
        result.allocatedTopics.map(topic => [topic.topicId, topic.allocatedMinutes])
    );

    const decisions = result.rankedTopics.map((topic, index) => ({
        topicId: topic.topicId,
        topicName: topic.topicName,
        subjectId: topic.subjectId,
        rank: index + 1,
        priorityScore: toDisplayPriority(topic.priorityScore),
        allocatedMinutes: minutesById.get(topic.topicId) ?? 0,
        summary: summariseDecision(topic, index + 1, minutesById.get(topic.topicId) ?? 0)
    }));

    const plan = buildStudyPlan({
        planId,
        studentId,
        generatedAt: deps.now().toISOString(),
        targetExamDate: body.targetExamDate,
        summary: result.summary,
        energyLevel: options.energyLevel,
        intensity: options.intensity,
        advisoryNotice: buildAdvisory(result.summary, options.adjustments),
        tasks
    });

    return {
        plan,
        decisions,
        deferredTopics: result.deferredTopics.map(topic => ({
            topicId: topic.topicId,
            topicName: topic.topicName
        })),
        excludedTopics,
        wellnessAdjustments: options.adjustments
    };
}

/**
 * Study Rescue Mode on an existing StudyPlan.
 *
 * request: { plan: StudyPlan, missedTaskIds?, completedTaskIds?,
 *            remainingMinutes, startTime?, energyLevel? }
 *
 * returns: { plan: StudyPlan, summary: RescueSummaryItem[] }
 */
export function rescueStudyPlan(request, deps = defaultDeps) {
    const body = requireObject(request, "Rescue request");
    const plan = requireObject(body.plan, "plan");

    if (!Array.isArray(plan.tasks)) {
        throw new Error("plan.tasks must be an array.");
    }

    // A real plan has a few dozen tasks; the cap keeps huge requests
    // from exceeding the Workers CPU limit.
    if (plan.tasks.length > MAX_RESCUE_TASKS) {
        throw new Error(`A plan can have at most ${MAX_RESCUE_TASKS} tasks to rescue.`);
    }

    const missed = toIdSet(body.missedTaskIds, "missedTaskIds");
    const completed = toIdSet(body.completedTaskIds, "completedTaskIds");
    const remainingMinutes = requireWholeMinutes(body.remainingMinutes, "remainingMinutes");

    // Step 1: Split tasks into done and still-to-do.
    const studyTasks = plan.tasks.filter(task => task && task.taskType !== "break");

    const isCompleted = task =>
        completed.has(task.id) || task.status === "completed";

    const isMissed = task =>
        missed.has(task.id) || task.status === "missed";

    const completedTasks = studyTasks.filter(isCompleted);

    const outstanding = studyTasks
        .filter(task => !isCompleted(task) && task.status !== "deferred")
        .map(task => ({
            id: task.id,
            topicId: task.topicId,
            subjectId: task.subjectId,
            title: task.title,
            description: task.description,
            durationMinutes: Math.round(Number(task.originalDurationMinutes ?? task.durationMinutes)),
            priorityScore: Number(task.priorityScore ?? 0),
            missed: isMissed(task),
            explanationFactors: task.explanationFactors
        }));

    if (outstanding.length === 0) {
        throw new Error("Nothing to rescue: every study task is completed or deferred.");
    }

    // Step 2: Session settings from the original plan.
    const energyLevel = body.energyLevel ?? plan.energyLevelUsed ?? "moderate";
    const crammingMode = Boolean(plan.crammingMode);

    // Whole minutes only; clients may send values like 12.5.
    const studyDurations = studyTasks
        .map(task => Math.round(Number(task.durationMinutes)))
        .filter(minutes => Number.isFinite(minutes) && minutes > 0);
    const breakDurations = plan.tasks
        .filter(task => task?.taskType === "break")
        .map(task => Math.round(Number(task.durationMinutes)))
        .filter(minutes => Number.isFinite(minutes) && minutes >= 0);

    const result = rescueSchedule({
        outstanding,
        availableMinutes: remainingMinutes,
        energyLevel,
        crammingMode,
        includeBreaks: true,
        sessionLength: studyDurations.length ? Math.max(...studyDurations) : undefined,
        breakDuration: breakDurations.length ? Math.min(...breakDurations) : undefined
    });

    // Step 3: Build the rescued plan, keeping the original wording.
    const decisionById = new Map(result.decisions.map(d => [d.id, d]));
    const overrides = new Map(outstanding.map(task => [task.id, {
        title: task.title,
        description: task.description,
        priorityScore: task.priorityScore,
        explanationFactors: task.explanationFactors,
        rescueNote: decisionById.get(task.id)?.reason
    }]));

    const planId = `plan-rescued-${deps.newId()}`;

    const newTasks = sessionsToTasks(result.sessions, {
        idPrefix: planId,
        startTime: body.startTime ?? "09:00",
        taskOverrides: overrides,
        breakFactor: {
            factor: "Burnout prevention",
            impactWeight: "medium",
            detail: "Breaks are kept during Rescue Mode so compressed study stays effective."
        }
    });

    const deferredTasks = outstanding
        .filter(task => decisionById.get(task.id)?.action === "deferred")
        .map(task => {
            const original = plan.tasks.find(t => t.id === task.id);

            return {
                ...original,
                status: "deferred",
                rescueNote: decisionById.get(task.id).reason
            };
        });

    const completedCopies = completedTasks.map(task => ({ ...task, status: "completed" }));

    const rescuedPlan = {
        ...buildStudyPlan({
            planId,
            studentId: plan.studentId,
            generatedAt: deps.now().toISOString(),
            targetExamDate: plan.targetExamDate,
            summary: { ...result.summary, crammingMode },
            energyLevel,
            intensity: plan.intensityUsed ?? "balanced",
            advisoryNotice:
                `Rescue Mode applied for ${remainingMinutes} minutes: ` +
                `${result.summary.retained} kept, ${result.summary.shortened} shortened, ` +
                `${result.summary.deferred} deferred. Breaks were kept.`,
            rescueApplied: true,
            tasks: [...completedCopies, ...newTasks, ...deferredTasks]
        })
    };

    // Step 4: RescueSummaryItem[] for the UI.
    const summary = [
        ...completedTasks.map(task => ({
            taskId: task.id,
            title: task.title,
            action: "completed",
            reason: "Already completed.",
            newDurationMinutes: 0
        })),
        ...result.decisions.map(decision => ({
            taskId: decision.id,
            title: outstanding.find(task => task.id === decision.id)?.title ?? "",
            action: decision.action,
            reason: decision.reason,
            newDurationMinutes: decision.newDurationMinutes
        }))
    ];

    return { plan: rescuedPlan, summary };
}

/**
 * Study Scenario Simulator.
 *
 * request: createStudyPlan request + { scenarios: Scenario[] }
 */
export function simulateStudyPlans(request) {
    const body = requireObject(request, "Simulation request");

    const { schedulerTopics } = resolveTopics(body);
    const options = resolveWellness(body);

    const baseInput = {
        topics: schedulerTopics,
        availableMinutes: options.availableMinutes,
        energyLevel: options.energyLevel,
        includeBreaks: body.includeBreaks ?? true,
        crammingMode: body.crammingMode,
        sessionLength: options.sessionLength,
        breakDuration: options.breakDuration
    };

    if (!Array.isArray(body.scenarios)) {
        throw new Error("scenarios must be an array.");
    }

    // Scenarios that change time, energy or intensity go back through
    // the wellness adapter, so caps and block lengths stay consistent.
    const scenarios = body.scenarios.map(scenario => {
        if (!scenario || typeof scenario !== "object") {
            return scenario;
        }

        const changesCapacity =
            scenario.availableMinutes !== undefined ||
            scenario.energyLevel !== undefined ||
            scenario.intensity !== undefined;

        if (!changesCapacity) {
            return scenario;
        }

        // Invalid scenario values are input errors and are thrown;
        // scenarios that are valid but cannot be scheduled are reported
        // per scenario by the simulator.
        const derived = resolveWellness({
            availableMinutes: scenario.availableMinutes ?? options.availableMinutes,
            wellnessCheckIn: {
                ...(body.wellnessCheckIn ?? {}),
                isOptionalSkipped: false,
                energyLevel: scenario.energyLevel ?? options.energyLevel,
                preferredIntensity: scenario.intensity ?? options.intensity
            }
        });

        return {
            ...scenario,
            availableMinutes: derived.availableMinutes,
            energyLevel: derived.energyLevel,
            sessionLength: scenario.sessionLength ?? derived.sessionLength,
            breakDuration: scenario.breakDuration ?? derived.breakDuration
        };
    });

    const result = simulateScenarios(baseInput, scenarios);

    // Sessions are only needed internally; keep the response small.
    const strip = ({ sessions, ...rest }) => rest;

    return {
        baseline: strip(result.baseline),
        scenarios: result.scenarios.map(strip)
    };
}

function resolveTopics(body) {
    const result = buildSchedulerTopics({
        subjects: body.subjects,
        topics: body.topics,
        performances: body.performances ?? [],
        options: {
            today: body.today,
            targetExamDate: body.targetExamDate || undefined
        }
    });

    if (result.schedulerTopics.length === 0) {
        throw new Error("No topics can be scheduled: check subjects and exam dates.");
    }

    return result;
}

/**
 * An explicit availableMinutes in the request overrides the check-in's
 * figure, but still goes through the wellness caps.
 */
function resolveWellness(body) {
    const minutes = body.availableMinutes === undefined
        ? undefined
        : requireWholeMinutes(body.availableMinutes, "availableMinutes");

    const checkIn = body.wellnessCheckIn && minutes !== undefined
        ? { ...body.wellnessCheckIn, availableMinutesToday: minutes }
        : body.wellnessCheckIn;

    return deriveScheduleOptions(
        checkIn,
        minutes === undefined ? {} : { availableMinutes: minutes }
    );
}

function buildAdvisory(summary, adjustments = []) {
    const parts = [];

    if (summary.crammingMode) {
        parts.push("Cramming Mode is on: shorter focused blocks on your weakest topics, with breaks kept. Sleep still matters most for recall.");
    } else {
        parts.push(`Balanced plan: ${summary.totalStudyMinutes} minutes of study and ${summary.totalBreakMinutes} minutes of breaks.`);
    }

    if (summary.topicsScheduled < summary.topicsPrioritised) {
        parts.push(`${summary.topicsPrioritised - summary.topicsScheduled} lower-priority topic(s) deferred to keep sessions meaningful.`);
    }

    return [...parts, ...adjustments].join(" ");
}

function requireObject(value, label) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new Error(`${label} must be an object.`);
    }

    return value;
}

function requireId(value, label) {
    if (typeof value !== "string" || !value.trim() || value.length > 100) {
        throw new Error(`${label} is required.`);
    }

    return value.trim();
}

function requireWholeMinutes(value, label) {
    if (!Number.isInteger(value) || value <= 0 || value > 24 * 60) {
        throw new Error(`${label} must be a whole number of minutes between 1 and 1440.`);
    }

    return value;
}

function toIdSet(value, label) {
    if (value === undefined) {
        return new Set();
    }

    if (!Array.isArray(value) || value.some(id => typeof id !== "string")) {
        throw new Error(`${label} must be an array of task ids.`);
    }

    return new Set(value);
}

export default { createStudyPlan, rescueStudyPlan, simulateStudyPlans };
