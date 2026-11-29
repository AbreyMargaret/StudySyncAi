
export function adjustWorkload(tasks, options = {}) {
    const { dailyHours = 8, energy = 1 } = options;

    // Step 1: Validate the inputs.
    if (!Array.isArray(tasks)) {
        throw new Error("Tasks must be an array.");
    }

    if (!Number.isFinite(dailyHours) || dailyHours <= 0) {
        throw new Error("Daily hours must be a positive number.");
    }

    if (!Number.isFinite(energy) || energy <= 0) {
        throw new Error("Energy must be a positive number.");
    }

    if (tasks.length === 0) {
        return [];
    }

    // Step 2: Validate and calculate task information.
    const normalized = tasks.map((task, index) => {
        if (!task || typeof task !== "object") {
            throw new Error("Each task must be an object.");
        }

        const duration = Number(
            task.duration ?? task.estimatedHours ?? 1
        );

        const priority = Number(task.priority ?? 1);
        const urgency = Number(task.urgency ?? 1);

        if (!Number.isFinite(duration) || duration <= 0) {
            throw new Error("Task duration must be positive.");
        }

        if (!Number.isFinite(priority) || priority < 0) {
            throw new Error("Task priority must be non-negative.");
        }

        if (!Number.isFinite(urgency) || urgency < 0) {
            throw new Error("Task urgency must be non-negative.");
        }

        const effort = Math.max(
            1,
            Math.round(
                (duration * (2 + urgency) + priority * 0.5) / energy
            )
        );

        return {
            ...task,
            duration,
            priority,
            urgency,
            effort,
            originalIndex: index
        };
    });

    // Step 3: Sort tasks by priority and urgency.
    normalized.sort((a, b) => {
        if (b.priority !== a.priority) {
            return b.priority - a.priority;
        }

        if (b.urgency !== a.urgency) {
            return b.urgency - a.urgency;
        }

        return a.originalIndex - b.originalIndex;
    });

    // Step 4: Calculate the workload adjustment.
    const totalHours = normalized.reduce(
        (sum, task) => sum + task.duration,
        0
    );

    const scale = totalHours > dailyHours
        ? dailyHours / totalHours
        : 1;

    // Step 5: Generate the adjusted workload.
    return normalized.map((task, index) => ({
        ...task,
        adjustedHours: Number(
            (task.duration * scale).toFixed(2)
        ),
        recommendedSlot: index + 1,
        totalDailyHours: dailyHours
    }));
}

export default { adjustWorkload };
