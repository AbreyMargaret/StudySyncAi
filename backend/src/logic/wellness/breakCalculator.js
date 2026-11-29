
import { SCHEDULER_CONFIG } from "../scheduler/schedulerConfig.js";

export function calculateBreaks(totalWorkMinutes, focusLevel = 1) {
    // Step 1: Validate inputs.
    if (
        !Number.isFinite(totalWorkMinutes) ||
        totalWorkMinutes <= 0
    ) {
        return 0;
    }

    if (
        !Number.isFinite(focusLevel) ||
        focusLevel < 1 ||
        focusLevel > 5
    ) {
        throw new Error("Focus level must be between 1 and 5.");
    }

    // Step 2: Determine the recommended work interval.
    const idealInterval = Math.max(
        20,
        55 - focusLevel * 10
    );

    // Step 3: Estimate the number of breaks.
    const breakCount = Math.floor(
        totalWorkMinutes / idealInterval
    );

    // Step 4: Calculate the suggested break duration.
    const suggestedBreak = Math.min(
        SCHEDULER_CONFIG.wellness.recommendedBreakDuration,
        Math.max(
            SCHEDULER_CONFIG.wellness.minimumBreakDuration,
            breakCount * 5 + focusLevel
        )
    );

    return suggestedBreak;
}

export default { calculateBreaks };
