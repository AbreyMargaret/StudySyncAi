
export function allocateStudyTime(topics, availableMinutes) {
    if (!Number.isInteger(availableMinutes) || availableMinutes <= 0) {
        throw new Error("Available time must be a positive integer.");
    }

    if (!Array.isArray(topics)) {
        throw new Error("Topics must be an array.");
    }

    if (!topics.length) {
        return [];
    }

    // Validate priority scores.
    topics.forEach(topic => {
        if (
            !Number.isFinite(topic.priorityScore) ||
            topic.priorityScore < 0
        ) {
            throw new Error("Invalid topic priority score.");
        }
    });

    const totalPriority = topics.reduce(
        (sum, topic) => sum + topic.priorityScore,
        0
    );

    // Calculate proportional study allocation.
    const weightedTopics = topics.map(topic => {
        const weight = totalPriority > 0
            ? topic.priorityScore / totalPriority
            : 1 / topics.length;

        const exactMinutes = availableMinutes * weight;
        const allocatedMinutes = Math.floor(exactMinutes);

        return {
            ...topic,
            allocatedMinutes,
            remainder: exactMinutes - allocatedMinutes
        };
    });

    // Distribute remaining minutes using largest remainder.
    let remaining = availableMinutes -
        weightedTopics.reduce(
            (sum, topic) => sum + topic.allocatedMinutes,
            0
        );

    const remainderRanking = [...weightedTopics].sort(
        (a, b) => b.remainder - a.remainder
    );

    for (let i = 0; i < remaining; i++) {
        remainderRanking[i].allocatedMinutes++;
    }

    // Preserve original priority order.
    return weightedTopics.map(
        ({ remainder, ...topic }) => topic
    );
}
