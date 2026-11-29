
import { SCHEDULER_CONFIG } from "./schedulerConfig.js";
import { generateSessions } from "./sessionGenerator.js";

/**
 * Largest number of study minutes that still fits in availableMinutes
 * once the breaks it needs are added (binary search).
 */
export function calculateStudyBudget(
    availableMinutes,
    sessionLimit,
    breakDuration,
    includeBreaks = true
) {
    if (!Number.isInteger(availableMinutes) || availableMinutes <= 0) {
        throw new Error("Available time must be a positive integer.");
    }

    if (!includeBreaks) {
        return availableMinutes;
    }

    const wellness = SCHEDULER_CONFIG.wellness;

    let studyBudget = 0;
    let low = 0;
    let high = availableMinutes;

    while (low <= high) {
        const middle = Math.floor((low + high) / 2);

        const studySessions = Math.ceil(
            middle / sessionLimit
        );

        const requiredBreaks = Math.max(
            0,
            studySessions - 1
        );

        const wellnessBreaks =
            wellness.enabled
                ? Math.max(
                    0,
                    Math.floor(
                        studySessions /
                        wellness.maxConsecutiveSessions
                    ) -
                    (
                        studySessions %
                        wellness.maxConsecutiveSessions === 0
                            ? 1
                            : 0
                    )
                )
                : 0;

        const requiredTime =
            middle +
            requiredBreaks * breakDuration +
            wellnessBreaks * Math.max(
                0,
                wellness.recommendedBreakDuration - breakDuration
            );

        if (requiredTime <= availableMinutes) {
            studyBudget = middle;
            low = middle + 1;
        } else {
            high = middle - 1;
        }
    }

    return studyBudget;
}

export function summariseSessions(sessions) {
    const totalStudyMinutes = sessions
        .filter(session => session.type === "study")
        .reduce((sum, session) => sum + session.durationMinutes, 0);

    const totalBreakMinutes = sessions
        .filter(session => session.type === "break")
        .reduce((sum, session) => sum + session.durationMinutes, 0);

    return {
        totalStudyMinutes,
        totalBreakMinutes,
        totalMinutes: totalStudyMinutes + totalBreakMinutes
    };
}

/**
 * Generates sessions and shrinks the study budget minute by minute
 * until study + breaks fit inside availableMinutes.
 *
 * allocate(budget) must return the topic list for generateSessions
 * (each item with allocatedMinutes).
 */
export function fitSessionsToTime({
    availableMinutes,
    studyBudget,
    allocate,
    energyLevel,
    includeBreaks,
    crammingMode,
    overrides = {}
}) {
    let budget = studyBudget;

    while (true) {
        const allocatedTopics = allocate(budget);

        const sessions = generateSessions(
            allocatedTopics,
            energyLevel,
            includeBreaks,
            crammingMode,
            overrides
        );

        const totals = summariseSessions(sessions);

        if (totals.totalMinutes <= availableMinutes) {
            return {
                studyBudget: budget,
                allocatedTopics,
                sessions,
                ...totals
            };
        }

        if (budget <= 0) {
            throw new Error(
                "Unable to fit schedule within available time."
            );
        }

        budget--;
    }
}
