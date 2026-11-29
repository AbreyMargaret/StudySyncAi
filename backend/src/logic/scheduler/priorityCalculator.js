
import { SCHEDULER_CONFIG } from "./schedulerConfig.js";

export function calculateTopicPriority(topic) {
    const {
        weakness,
        uncertainty,
        urgency,
        difficulty,
        confidenceGap: confidenceGapWeight = 0
    } = SCHEDULER_CONFIG.priorityWeights;

    const total = Number(topic.total ?? 0);
    const accuracy = Number(topic.accuracy);
    const topicDifficulty = Number(topic.difficulty ?? 3);

    const daysUntilExam = topic.daysUntilExam == null
        ? null
        : Number(topic.daysUntilExam);

    // Optional: reported confidence − quiz accuracy (percentage points).
    const confidenceGap = topic.confidenceGap == null
        ? null
        : Number(topic.confidenceGap);

    // Validate topic data.
    if (
        !topic.id ||
        !topic.name ||
        !Number.isFinite(accuracy) ||
        accuracy < 0 ||
        accuracy > 100 ||
        !Number.isFinite(total) ||
        total < 0 ||
        !Number.isFinite(topicDifficulty) ||
        topicDifficulty < 1 ||
        topicDifficulty > 5 ||
        (
            daysUntilExam !== null &&
            (!Number.isFinite(daysUntilExam) || daysUntilExam < 0)
        ) ||
        (
            confidenceGap !== null &&
            (
                !Number.isFinite(confidenceGap) ||
                confidenceGap < -100 ||
                confidenceGap > 100
            )
        )
    ) {
        throw new Error("Invalid topic performance data.");
    }

    // 1. Weakness: lower accuracy means higher priority.
    const weaknessScore = 1 - accuracy / 100;

    // 2. Uncertainty: fewer attempts mean less confidence.
    const uncertaintyScore = total === 0
        ? 1
        : 1 / Math.sqrt(total);

    // 3. Difficulty: normalise difficulty from 1-5 to 0-1.
    const difficultyScore = (topicDifficulty - 1) / 4;

    // 4. Exam urgency.
    let urgencyScore = 0;

    if (daysUntilExam !== null) {
        const thresholds = SCHEDULER_CONFIG.urgencyThresholds;

        if (daysUntilExam <= thresholds.critical) {
            urgencyScore = 1;
        } else if (daysUntilExam <= thresholds.high) {
            urgencyScore = 0.8;
        } else if (daysUntilExam <= thresholds.moderate) {
            urgencyScore = 0.6;
        } else {
            urgencyScore = Math.max(
                0,
                0.6 * (30 - daysUntilExam) /
                (30 - thresholds.moderate)
            );
        }
    }

    // 5. Confidence gap: overconfidence (confidence above accuracy)
    // signals false mastery. Underconfidence does not add priority.
    const confidenceGapScore = confidenceGap === null
        ? 0
        : Math.min(
            1,
            Math.max(0, confidenceGap) /
            SCHEDULER_CONFIG.confidenceGapCeiling
        );

    // Calculate combined priority score.
    const priority =
        weaknessScore * weakness +
        uncertaintyScore * uncertainty +
        urgencyScore * urgency +
        difficultyScore * difficulty +
        confidenceGapScore * confidenceGapWeight;

    return {
        topicId: topic.id,
        topicName: topic.name,
        subjectId: topic.subjectId ?? null,
        accuracy,
        total,
        difficulty: topicDifficulty,
        daysUntilExam,
        confidenceGap,
        weaknessScore: Number(weaknessScore.toFixed(4)),
        uncertaintyScore: Number(uncertaintyScore.toFixed(4)),
        urgencyScore: Number(urgencyScore.toFixed(4)),
        difficultyScore: Number(difficultyScore.toFixed(4)),
        confidenceGapScore: Number(confidenceGapScore.toFixed(4)),
        priorityScore: Number(priority.toFixed(4))
    };
}

export function rankTopics(topics) {
    if (!Array.isArray(topics)) {
        throw new Error("Topics must be an array.");
    }

    return topics
        .map(calculateTopicPriority)
        .sort((a, b) => b.priorityScore - a.priorityScore);
}
