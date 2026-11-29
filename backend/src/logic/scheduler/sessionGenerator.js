
import { SCHEDULER_CONFIG } from "./schedulerConfig.js";

/**
 * Works out the study-block length and break length for a plan.
 * Shared by the scheduler, Study Rescue and the scenario simulator
 * so every module applies the same rules.
 *
 * overrides.sessionLength / overrides.breakDuration come from the
 * wellness check-in (see wellness/wellnessAdapter.js).
 */
export function resolveSessionSettings(
    energyLevel = "moderate",
    crammingMode = false,
    overrides = {}
) {
    if (typeof crammingMode !== "boolean") {
        throw new Error("Invalid scheduling options.");
    }

    if (!overrides || typeof overrides !== "object") {
        throw new Error("Session overrides must be an object.");
    }

    const sessionLengths = {
        low: SCHEDULER_CONFIG.lightSessionLength,
        moderate: SCHEDULER_CONFIG.moderateSessionLength,
        high: SCHEDULER_CONFIG.intenseSessionLength
    };

    const energySession = sessionLengths[energyLevel];

    if (!Number.isFinite(energySession) || energySession <= 0) {
        throw new Error("Invalid energy level or session configuration.");
    }

    const { sessionLength, breakDuration: breakOverride } = overrides;

    if (
        sessionLength !== undefined &&
        (!Number.isInteger(sessionLength) || sessionLength <= 0)
    ) {
        throw new Error("Session length must be a positive whole number.");
    }

    if (
        breakOverride !== undefined &&
        (!Number.isInteger(breakOverride) || breakOverride < 0)
    ) {
        throw new Error("Break duration must be a non-negative whole number.");
    }

    // Validate Cramming Mode configuration.
    const crammingConfig = SCHEDULER_CONFIG.crammingMode;

    if (
        !Number.isFinite(crammingConfig.maxSessionLength) ||
        crammingConfig.maxSessionLength <= 0 ||
        !Number.isFinite(crammingConfig.breakDuration) ||
        crammingConfig.breakDuration < 0
    ) {
        throw new Error("Invalid Cramming Mode configuration.");
    }

    const maxSession = sessionLength ?? energySession;

    const sessionLimit = crammingMode
        ? Math.min(maxSession, crammingConfig.maxSessionLength)
        : maxSession;

    const breakDuration = breakOverride ?? (
        crammingMode
            ? crammingConfig.breakDuration
            : SCHEDULER_CONFIG.breakDuration
    );

    if (
        !Number.isFinite(sessionLimit) ||
        sessionLimit <= 0 ||
        !Number.isFinite(breakDuration) ||
        breakDuration < 0
    ) {
        throw new Error("Invalid session configuration.");
    }

    return { sessionLimit, breakDuration };
}

/**
 * Longest break the generator can insert with these settings.
 */
export function maxBreakDuration(breakDuration) {
    const wellness = SCHEDULER_CONFIG.wellness;

    return Math.max(
        breakDuration,
        wellness.minimumBreakDuration,
        wellness.recommendedBreakDuration
    );
}

export function generateSessions(
    topics,
    energyLevel = "moderate",
    includeBreaks = true,
    crammingMode = false,
    overrides = {}
) {
    // Step 1: Validate inputs.
    if (!Array.isArray(topics)) {
        throw new Error("Topics must be an array.");
    }

    if (
        typeof includeBreaks !== "boolean" ||
        typeof crammingMode !== "boolean"
    ) {
        throw new Error("Invalid scheduling options.");
    }

    // Step 2: Apply energy, Cramming Mode and wellness overrides.
    const { sessionLimit, breakDuration } = resolveSessionSettings(
        energyLevel,
        crammingMode,
        overrides
    );

    // Step 3: Validate wellness configuration.
    const wellness = SCHEDULER_CONFIG.wellness;

    if (
        typeof wellness.enabled !== "boolean" ||
        !Number.isInteger(wellness.minimumBreakDuration) ||
        wellness.minimumBreakDuration < 0 ||
        !Number.isInteger(wellness.recommendedBreakDuration) ||
        wellness.recommendedBreakDuration <
            wellness.minimumBreakDuration ||
        !Number.isInteger(wellness.maxConsecutiveSessions) ||
        wellness.maxConsecutiveSessions <= 0
    ) {
        throw new Error("Invalid wellness configuration.");
    }

    const wellnessEnabled =
        includeBreaks && wellness.enabled;

    const maxConsecutiveSessions =
        wellness.maxConsecutiveSessions;

    const minimumFragment = Math.max(
        0,
        Number(SCHEDULER_CONFIG.minimumSessionFragment ?? 0)
    );

    // Step 4: Validate topic allocations.
    topics.forEach(topic => {
        if (
            !Number.isFinite(topic.allocatedMinutes) ||
            topic.allocatedMinutes < 0
        ) {
            throw new Error("Invalid topic time allocation.");
        }
    });

    // Step 5: Generate study sessions.
    const sessions = [];

    let sessionNumber = 1;
    let studySinceBreak = 0;
    let consecutiveStudySessions = 0;

    const takeBreak = reachedWellnessLimit => {
        if (includeBreaks) {
            sessions.push({
                sessionId: sessionNumber++,
                topicId: null,
                topicName: null,
                subjectId: null,
                sourceTaskId: null,
                activity: "Study break",
                durationMinutes: reachedWellnessLimit
                    ? maxBreakDuration(breakDuration)
                    : Math.max(
                        breakDuration,
                        wellness.minimumBreakDuration
                    ),
                type: "break"
            });
        }

        studySinceBreak = 0;

        if (reachedWellnessLimit) {
            consecutiveStudySessions = 0;
        }
    };

    topics.forEach((topic, index) => {
        let remaining = topic.allocatedMinutes;

        // Avoid tiny fragments when a topic starts mid-block: take the
        // break first if only a sliver of the block is left, or if the
        // topic would spill a sliver into the next block but fits
        // whole in a fresh one.
        const leftInBlock = sessionLimit - studySinceBreak;
        const spill = remaining - leftInBlock;

        if (
            spill > 0 &&
            studySinceBreak > 0 &&
            (
                leftInBlock < minimumFragment ||
                (spill < minimumFragment && remaining <= sessionLimit)
            )
        ) {
            takeBreak(
                wellnessEnabled &&
                consecutiveStudySessions >= maxConsecutiveSessions
            );
        }

        while (remaining > 0) {
            const capacity = sessionLimit - studySinceBreak;
            let duration = Math.min(remaining, capacity);

            // Rebalance so the topic's last chunk is not a tiny tail
            // (e.g. 15 + 15 + 1 becomes 15 + 11 + 5).
            // The shortened chunk closes its block so the tail starts a
            // fresh block (same number of breaks as without rebalancing).
            const tail = remaining - duration;
            let closesBlock = false;

            if (
                tail > 0 &&
                tail < minimumFragment &&
                remaining - minimumFragment >= minimumFragment
            ) {
                duration = Math.min(duration, remaining - minimumFragment);
                closesBlock = true;
            }

            if (duration <= 0) {
                throw new Error("Invalid study session capacity.");
            }

            sessions.push({
                sessionId: sessionNumber++,
                topicId: topic.topicId,
                topicName: topic.topicName,
                subjectId: topic.subjectId ?? null,
                sourceTaskId: topic.sourceTaskId ?? null,

                activity: topic.activity ?? (
                    topic.accuracy < 50
                        ? "Concept review and practice"
                        : "Knowledge reinforcement"
                ),

                durationMinutes: duration,
                type: "study"
            });

            remaining -= duration;
            studySinceBreak += duration;
            consecutiveStudySessions++;

            const hasMoreWork =
                remaining > 0 ||
                topics.slice(index + 1).some(
                    t => t.allocatedMinutes > 0
                );

            const reachedSessionLimit =
                closesBlock || studySinceBreak >= sessionLimit;

            const reachedWellnessLimit =
                wellnessEnabled &&
                consecutiveStudySessions >= maxConsecutiveSessions;

            const needsBreak =
                reachedSessionLimit || reachedWellnessLimit;

            // Step 6: Add breaks when required.
            if (needsBreak && hasMoreWork) {
                takeBreak(reachedWellnessLimit);
            } else if (needsBreak) {
                studySinceBreak = 0;

                if (reachedWellnessLimit) {
                    consecutiveStudySessions = 0;
                }
            }
        }
    });

    return sessions;
}
