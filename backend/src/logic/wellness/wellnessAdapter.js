
import {
    ENERGY_LEVELS,
    SCHEDULER_CONFIG,
    STUDY_INTENSITIES
} from "../scheduler/schedulerConfig.js";

/**
 * Turns a voluntary wellness check-in into scheduler settings.
 *
 * Input (WellnessCheckIn from the app, all fields optional):
 *   { energyLevel, preferredIntensity, availableMinutesToday,
 *     preferredBlockMinutes, breakMinutesPerBlock, isOptionalSkipped }
 *
 * Output (spread straight into generateStudyPlan input):
 *   { energyLevel, intensity, availableMinutes, sessionLength,
 *     breakDuration, adjustments: string[] }
 *
 * `adjustments` explains every change in plain language so the
 * Explainable Decisions UI can show why the plan looks the way it does.
 */
export function deriveScheduleOptions(checkIn, defaults = {}) {
    const wellness = SCHEDULER_CONFIG.wellness;
    const fallbackMinutes = defaults.availableMinutes ?? 120;

    if (!Number.isInteger(fallbackMinutes) || fallbackMinutes <= 0) {
        throw new Error("Default available time must be a positive integer.");
    }

    // Step 1: Skipped or missing check-in → neutral defaults.
    if (!checkIn || checkIn.isOptionalSkipped) {
        const availableMinutes = Math.min(
            fallbackMinutes,
            wellness.maxDailyStudyMinutes
        );

        return {
            energyLevel: "moderate",
            intensity: "balanced",
            availableMinutes,
            sessionLength: undefined,
            breakDuration: undefined,
            adjustments: [
                "No wellness check-in today, so standard session lengths and breaks are used."
            ]
        };
    }

    if (typeof checkIn !== "object") {
        throw new Error("Wellness check-in must be an object.");
    }

    // Step 2: Validate the check-in.
    const energyLevel = checkIn.energyLevel ?? "moderate";
    const intensity = checkIn.preferredIntensity ?? "balanced";

    if (!ENERGY_LEVELS.includes(energyLevel)) {
        throw new Error("Energy level must be low, moderate or high.");
    }

    if (!STUDY_INTENSITIES.includes(intensity)) {
        throw new Error("Study intensity must be light, balanced or focused.");
    }

    const statedMinutes = optionalWholeNumber(
        checkIn.availableMinutesToday,
        "Available minutes"
    );
    const preferredBlock = optionalWholeNumber(
        checkIn.preferredBlockMinutes,
        "Preferred block length"
    );
    const preferredBreak = optionalWholeNumber(
        checkIn.breakMinutesPerBlock,
        "Break length",
        true
    );

    const adjustments = [];

    // Step 3: Daily study time, scaled by energy and capped for safety.
    let availableMinutes = statedMinutes ?? fallbackMinutes;
    const workloadMultiplier =
        wellness.workloadMultiplierByEnergy[energyLevel];

    if (workloadMultiplier < 1) {
        const reduced = Math.max(
            wellness.minimumSessionLength,
            Math.round(availableMinutes * workloadMultiplier)
        );

        if (reduced < availableMinutes) {
            adjustments.push(
                `Low energy reported, so ${reduced} of your ${availableMinutes} available minutes are scheduled.`
            );
            availableMinutes = reduced;
        }
    }

    if (availableMinutes > wellness.maxDailyStudyMinutes) {
        adjustments.push(
            `Study time capped at ${wellness.maxDailyStudyMinutes} minutes to avoid an unhealthy marathon session.`
        );
        availableMinutes = wellness.maxDailyStudyMinutes;
    }

    // Step 4: Session length from energy × intensity, or the student's
    // preferred block, kept within safe bounds for their energy.
    const energySession = {
        low: SCHEDULER_CONFIG.lightSessionLength,
        moderate: SCHEDULER_CONFIG.moderateSessionLength,
        high: SCHEDULER_CONFIG.intenseSessionLength
    }[energyLevel];

    const intensityMultiplier =
        wellness.sessionMultiplierByIntensity[intensity];

    const maxForEnergy = wellness.maxSessionLengthByEnergy[energyLevel];

    const requestedSession = preferredBlock ??
        Math.round(energySession * intensityMultiplier);

    const sessionLength = clamp(
        requestedSession,
        wellness.minimumSessionLength,
        maxForEnergy
    );

    if (preferredBlock !== undefined && sessionLength !== preferredBlock) {
        adjustments.push(
            `Study blocks set to ${sessionLength} minutes (you asked for ${preferredBlock}) to suit ${energyLevel} energy.`
        );
    } else {
        adjustments.push(
            `Study blocks of ${sessionLength} minutes match ${energyLevel} energy and ${intensity} intensity.`
        );
    }

    // Step 5: Break length. Low energy always gets the recommended break.
    const minimumBreak = energyLevel === "low"
        ? wellness.recommendedBreakDuration
        : wellness.minimumBreakDuration;

    const breakDuration = Math.max(
        minimumBreak,
        preferredBreak ?? SCHEDULER_CONFIG.breakDuration
    );

    if (preferredBreak !== undefined && breakDuration !== preferredBreak) {
        adjustments.push(
            `Breaks lengthened to ${breakDuration} minutes to support recovery.`
        );
    } else if (energyLevel === "low") {
        adjustments.push(
            `Longer ${breakDuration}-minute breaks added because energy is low.`
        );
    }

    return {
        energyLevel,
        intensity,
        availableMinutes,
        sessionLength,
        breakDuration,
        adjustments
    };
}

function optionalWholeNumber(value, label, allowZero = false) {
    if (value === undefined || value === null) {
        return undefined;
    }

    const number = Number(value);

    if (
        !Number.isFinite(number) ||
        number < 0 ||
        (!allowZero && number === 0)
    ) {
        throw new Error(`${label} must be a ${allowZero ? "non-negative" : "positive"} number.`);
    }

    return Math.round(number);
}

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

export default { deriveScheduleOptions };
