
export const SCHEDULER_CONFIG = {

    defaultSessionLength: 25,
    lightSessionLength: 15,
    moderateSessionLength: 25,
    intenseSessionLength: 35,


    breakDuration: 5,

    // Shortest study fragment worth starting before a break.
    // Prevents 1–4 minute "topic switch" sessions at the end of a block.
    minimumSessionFragment: 5,

    // Each topic in a plan should get at least this many minutes.
    // Lower-priority topics beyond this capacity are deferred.
    minimumTopicMinutes: 10,


    priorityWeights: {
        weakness: 0.4,
        uncertainty: 0.2,
        urgency: 0.25,
        difficulty: 0.15,
        // Additive bonus for overconfidence (Confidence Gap Detector).
        // Topics without confidence data receive 0 for this component.
        confidenceGap: 0.15
    },

    // Confidence gap (reported confidence − accuracy, in percentage
    // points) at which the confidence-gap score reaches its maximum.
    confidenceGapCeiling: 50,


    urgencyThresholds: {
        critical: 1,
        high: 3,
        moderate: 7
    },


    crammingMode: {
        enabled: true,
        activationDays: 7,
        maxSessionLength: 15,
        breakDuration: 5
    },


    wellness: {
        enabled: true,
        minimumBreakDuration: 5,
        recommendedBreakDuration: 10,
        maxConsecutiveSessions: 3,

        // Guardrail: never plan more than this much in one day.
        maxDailyStudyMinutes: 300,

        // Session length bounds when a student sets their own block length.
        minimumSessionLength: 10,
        maxSessionLengthByEnergy: {
            low: 20,
            moderate: 35,
            high: 50
        },

        // Share of the stated available time that is actually scheduled.
        workloadMultiplierByEnergy: {
            low: 0.75,
            moderate: 1,
            high: 1
        },

        // Scales the energy-based session length.
        sessionMultiplierByIntensity: {
            light: 0.8,
            balanced: 1,
            focused: 1.2
        }
    }
};

export const ENERGY_LEVELS = ["low", "moderate", "high"];
export const STUDY_INTENSITIES = ["light", "balanced", "focused"];
