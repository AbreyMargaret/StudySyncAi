
export function calculateUrgency(task = {}) {
    const priority = Number(task.priority ?? 1);
    const urgency = Number(task.urgency ?? 1);
    const deadlineHours = Number(task.deadlineHours ?? 24);
    const complexity = Number(task.complexity ?? 1);

    // Validate inputs.
    if (
        ![priority, urgency, complexity].every(
            value => Number.isFinite(value) && value >= 1 && value <= 5
        )
    ) {
        throw new Error("Priority, urgency and complexity must be between 1 and 5.");
    }

    if (!Number.isFinite(deadlineHours) || deadlineHours < 0) {
        throw new Error("Deadline must be a non-negative number.");
    }

    // Normalise the 1–5 values.
    const priorityScore = ((priority - 1) / 4) * 30;
    const urgencyScore = ((urgency - 1) / 4) * 25;
    const complexityScore = ((complexity - 1) / 4) * 15;

    // Closer deadlines receive higher scores.
    const deadlineScore =
        ((24 - Math.min(deadlineHours, 24)) / 24) * 30;

    const score =
        priorityScore +
        urgencyScore +
        deadlineScore +
        complexityScore;

    if (score >= 75) return "critical";
    if (score >= 55) return "high";
    if (score >= 30) return "medium";

    return "low";
}

export default { calculateUrgency };
