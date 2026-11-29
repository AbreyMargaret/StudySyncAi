
import { SCHEDULER_CONFIG } from "./schedulerConfig.js";
import { resolveSessionSettings } from "./sessionGenerator.js";
import {
    calculateStudyBudget,
    fitSessionsToTime
} from "./planFitter.js";

/**
 * Study Rescue Mode.
 *
 * Re-plans outstanding work (missed + not-yet-done tasks) into the time
 * the student has left. Highest-priority tasks are kept whole; when time
 * is short, lower-priority tasks are shortened, then deferred. Breaks are
 * kept so the compressed plan stays sustainable.
 *
 * input:
 *   outstanding: [{ id, topicId, subjectId, title, description,
 *                   durationMinutes, priorityScore, missed }]
 *   availableMinutes, energyLevel, crammingMode, includeBreaks,
 *   sessionLength?, breakDuration?
 *
 * returns: { sessions, decisions, summary }
 *   decisions: [{ id, action: "retained" | "shortened" | "deferred",
 *                 newDurationMinutes, reason }]
 */
export function rescueSchedule(input) {
    if (!input || typeof input !== "object") {
        throw new Error("Invalid rescue input.");
    }

    const {
        outstanding,
        availableMinutes,
        energyLevel = "moderate",
        crammingMode = false,
        includeBreaks = true,
        sessionLength,
        breakDuration: breakOverride
    } = input;

    // Step 1: Validate input.
    if (!Array.isArray(outstanding)) {
        throw new Error("Outstanding tasks must be an array.");
    }

    if (!Number.isInteger(availableMinutes) || availableMinutes <= 0) {
        throw new Error("Remaining time must be a positive whole number of minutes.");
    }

    if (typeof includeBreaks !== "boolean") {
        throw new Error("includeBreaks must be true or false.");
    }

    outstanding.forEach(task => {
        if (
            !task ||
            typeof task.id !== "string" ||
            !Number.isFinite(task.durationMinutes) ||
            task.durationMinutes <= 0 ||
            !Number.isFinite(task.priorityScore)
        ) {
            throw new Error("Each outstanding task needs an id, a positive duration and a priority score.");
        }
    });

    const overrides = {};
    if (sessionLength !== undefined) overrides.sessionLength = sessionLength;
    if (breakOverride !== undefined) overrides.breakDuration = breakOverride;

    const { sessionLimit, breakDuration } = resolveSessionSettings(
        energyLevel,
        crammingMode,
        overrides
    );

    // Step 2: Order by priority (missed tasks first on ties,
    // then original order).
    const ordered = outstanding
        .map((task, index) => ({ ...task, originalIndex: index }))
        .sort((a, b) => {
            if (b.priorityScore !== a.priorityScore) {
                return b.priorityScore - a.priorityScore;
            }

            if (Boolean(b.missed) !== Boolean(a.missed)) {
                return b.missed ? 1 : -1;
            }

            return a.originalIndex - b.originalIndex;
        });

    // Step 3: Fit outstanding work into the remaining study budget.
    const initialBudget = calculateStudyBudget(
        availableMinutes,
        sessionLimit,
        breakDuration,
        includeBreaks
    );

    const fitted = fitSessionsToTime({
        availableMinutes,
        studyBudget: initialBudget,
        allocate: budget => allocateByPriority(ordered, budget),
        energyLevel,
        includeBreaks,
        crammingMode,
        overrides
    });

    // Step 4: Record what happened to each task.
    const grantedById = new Map(
        fitted.allocatedTopics.map(item => [item.sourceTaskId, item.allocatedMinutes])
    );

    const decisions = ordered.map(task => {
        const granted = grantedById.get(task.id) ?? 0;
        const label = task.missed ? "Missed task" : "Task";

        if (granted >= task.durationMinutes) {
            return {
                id: task.id,
                action: "retained",
                newDurationMinutes: granted,
                reason: `${label} kept in full: it is among the highest priorities for the time left.`
            };
        }

        if (granted > 0) {
            return {
                id: task.id,
                action: "shortened",
                newDurationMinutes: granted,
                reason: `${label} shortened from ${task.durationMinutes} to ${granted} minutes so higher-priority work still fits.`
            };
        }

        return {
            id: task.id,
            action: "deferred",
            newDurationMinutes: 0,
            reason: `${label} deferred to a later day: not enough time left today after higher-priority work.`
        };
    });

    const count = action => decisions.filter(d => d.action === action).length;

    return {
        sessions: fitted.sessions,
        decisions,
        summary: {
            availableMinutes,
            totalStudyMinutes: fitted.totalStudyMinutes,
            totalBreakMinutes: fitted.totalBreakMinutes,
            totalMinutes: fitted.totalMinutes,
            remainingMinutes: availableMinutes - fitted.totalMinutes,
            requestedStudyMinutes: outstanding.reduce(
                (sum, task) => sum + task.durationMinutes,
                0
            ),
            retained: count("retained"),
            shortened: count("shortened"),
            deferred: count("deferred"),
            crammingMode,
            sessionLength: sessionLimit,
            breakDuration
        }
    };
}

/**
 * Two passes over tasks in priority order:
 *  1. give each task a minimum useful chunk, so as many important
 *     tasks as possible are touched;
 *  2. top tasks back up to their full length.
 */
export function allocateByPriority(orderedTasks, budget) {
    const minimumChunk = SCHEDULER_CONFIG.minimumTopicMinutes;
    const granted = orderedTasks.map(() => 0);
    let left = budget;

    orderedTasks.forEach((task, index) => {
        const chunk = Math.min(task.durationMinutes, minimumChunk);

        if (left >= chunk) {
            granted[index] = chunk;
            left -= chunk;
        }
    });

    orderedTasks.forEach((task, index) => {
        if (granted[index] === 0 || left <= 0) {
            return;
        }

        const extra = Math.min(task.durationMinutes - granted[index], left);
        granted[index] += extra;
        left -= extra;
    });

    return orderedTasks.map((task, index) => ({
        topicId: task.topicId ?? null,
        topicName: task.title ?? "Study task",
        subjectId: task.subjectId ?? null,
        sourceTaskId: task.id,
        activity: task.description,
        allocatedMinutes: granted[index]
    }));
}

export default { rescueSchedule, allocateByPriority };
