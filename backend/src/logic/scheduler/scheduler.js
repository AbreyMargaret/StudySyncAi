
import { SCHEDULER_CONFIG } from "./schedulerConfig.js";
import { rankTopics } from "./priorityCalculator.js";
import { allocateStudyTime } from "./timeAllocator.js";
import {
    maxBreakDuration,
    resolveSessionSettings
} from "./sessionGenerator.js";
import {
    calculateStudyBudget,
    fitSessionsToTime
} from "./planFitter.js";

/**
 * Decides whether Cramming Mode applies.
 * An explicit true/false always overrides automatic detection.
 */
export function detectCrammingMode(topics, crammingMode) {
    const automaticCrammingMode =
        SCHEDULER_CONFIG.crammingMode.enabled &&
        topics.some(topic =>
            topic.daysUntilExam != null &&
            topic.daysUntilExam <=
            SCHEDULER_CONFIG.crammingMode.activationDays
        );

    return crammingMode ?? automaticCrammingMode;
}

export function generateStudyPlan(input) {
    if (!input || typeof input !== "object") {
        throw new Error("Invalid scheduler input.");
    }

    const {
        topics,
        availableMinutes,
        energyLevel = "moderate",
        includeBreaks = true,
        crammingMode,
        sessionLength,
        breakDuration: breakOverride
    } = input;

    // Step 1: Validate input.
    if (!Array.isArray(topics) || topics.length === 0) {
        throw new Error("At least one topic is required.");
    }

    if (!Number.isInteger(availableMinutes) || availableMinutes <= 0) {
        throw new Error("Available time must be a positive integer.");
    }

    if (typeof includeBreaks !== "boolean") {
        throw new Error("includeBreaks must be true or false.");
    }

    if (
        crammingMode !== undefined &&
        typeof crammingMode !== "boolean"
    ) {
        throw new Error("Cramming Mode must be true or false.");
    }

    // Step 2: Automatically detect Cramming Mode.
    const useCrammingMode = detectCrammingMode(topics, crammingMode);

    // Step 3: Rank topics by priority.
    const rankedTopics = rankTopics(topics);

    // Step 4: Determine session configuration
    // (energy level, Cramming Mode and wellness overrides).
    const overrides = {};
    if (sessionLength !== undefined) overrides.sessionLength = sessionLength;
    if (breakOverride !== undefined) overrides.breakDuration = breakOverride;

    const { sessionLimit, breakDuration } = resolveSessionSettings(
        energyLevel,
        useCrammingMode,
        overrides
    );

    // Step 5: Calculate the maximum study budget.
    const initialBudget = calculateStudyBudget(
        availableMinutes,
        sessionLimit,
        breakDuration,
        includeBreaks
    );

    // Step 6: Keep only as many topics as the budget can meaningfully
    // cover. Lower-priority topics are deferred, not squeezed into
    // 2-minute slots.
    const minimumTopicMinutes = SCHEDULER_CONFIG.minimumTopicMinutes;

    let topicCapacity = Math.max(
        1,
        Math.floor(initialBudget / minimumTopicMinutes)
    );

    // Proportional allocation can still give a low-priority topic only
    // a few minutes; drop the lowest-ranked topic until all have enough.
    while (
        topicCapacity > 1 &&
        allocateStudyTime(
            rankedTopics.slice(0, topicCapacity),
            initialBudget
        ).some(topic => topic.allocatedMinutes < minimumTopicMinutes)
    ) {
        topicCapacity--;
    }

    const scheduledTopics = rankedTopics.slice(0, topicCapacity);
    const deferredTopics = rankedTopics.slice(topicCapacity);

    // Step 7: Allocate time by priority, generate sessions and
    // shrink the budget until study + breaks fit.
    const fitted = fitSessionsToTime({
        availableMinutes,
        studyBudget: initialBudget,
        allocate: budget => allocateStudyTime(scheduledTopics, budget),
        energyLevel,
        includeBreaks,
        crammingMode: useCrammingMode,
        overrides
    });

    const {
        allocatedTopics,
        sessions,
        totalStudyMinutes,
        totalBreakMinutes,
        totalMinutes
    } = fitted;

    const remainingMinutes =
        availableMinutes - totalMinutes;

    // Step 8: Enforce scheduling constraints.
    if (remainingMinutes < 0) {
        throw new Error(
            "Generated schedule exceeds available time."
        );
    }

    if (
        sessions.some(
            session =>
                session.durationMinutes >
                    (
                        session.type === "study"
                            ? sessionLimit
                            : maxBreakDuration(breakDuration)
                    )
        )
    ) {
        throw new Error("Session duration exceeds configured limits.");
    }

    // Step 9: Return study plan.
    return {
        success: true,

        summary: {
            availableMinutes,
            totalStudyMinutes,
            totalBreakMinutes,
            totalMinutes,
            remainingMinutes,
            topicsPrioritised: rankedTopics.length,
            topicsScheduled: scheduledTopics.length,
            crammingMode: useCrammingMode,
            sessionLength: sessionLimit,
            breakDuration
        },

        rankedTopics,
        allocatedTopics,
        deferredTopics,
        sessions
    };
}
