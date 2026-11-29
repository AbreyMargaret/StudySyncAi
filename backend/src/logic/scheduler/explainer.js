
import { SCHEDULER_CONFIG } from "./schedulerConfig.js";

/**
 * Explainable Study Decisions.
 *
 * Turns a ranked topic from priorityCalculator.js into the app's
 * ExplanationFactor[] shape: { factor, impactWeight, detail }.
 *
 * impactWeight is each factor's share of the topic's priority score:
 *   high ≥ 30%, medium ≥ 10%, otherwise low.
 */
export function explainTopicPriority(rankedTopic, context = {}) {
    if (!rankedTopic || typeof rankedTopic !== "object") {
        throw new Error("A ranked topic is required to explain priority.");
    }

    const weights = SCHEDULER_CONFIG.priorityWeights;
    const total = rankedTopic.priorityScore > 0
        ? rankedTopic.priorityScore
        : 1;

    const impact = (score, weight) => {
        const share = (score * weight) / total;

        if (share >= 0.3) return "high";
        if (share >= 0.1) return "medium";
        return "low";
    };

    const factors = [];
    const {
        accuracy,
        total: attempts,
        difficulty,
        daysUntilExam,
        confidenceGap
    } = rankedTopic;

    // 1. Weakness (quiz accuracy).
    if (context.assessed === false || attempts === 0) {
        factors.push({
            factor: "Not yet assessed",
            impactWeight: impact(rankedTopic.uncertaintyScore, weights.uncertainty),
            detail: "No quiz results yet, so this topic is scheduled to find hidden gaps early."
        });
    } else {
        factors.push({
            factor: `Quiz accuracy ${accuracy}%`,
            impactWeight: impact(rankedTopic.weaknessScore, weights.weakness),
            detail: accuracy < 50
                ? `Accuracy of ${accuracy}% shows a clear knowledge gap, so concept review comes first.`
                : accuracy < 80
                    ? `Accuracy of ${accuracy}% is improving but not yet secure.`
                    : `Accuracy of ${accuracy}% is strong; a short reinforcement session keeps it fresh.`
        });

        if (rankedTopic.uncertaintyScore >= 0.5) {
            factors.push({
                factor: `Only ${attempts} quiz attempt${attempts === 1 ? "" : "s"}`,
                impactWeight: impact(rankedTopic.uncertaintyScore, weights.uncertainty),
                detail: "Few attempts means the accuracy figure is less certain, so this topic gets extra attention."
            });
        }
    }

    // 2. Confidence gap.
    if (confidenceGap != null && confidenceGap >= 15) {
        factors.push({
            factor: `Confidence gap +${Math.round(confidenceGap)} pts`,
            impactWeight: impact(rankedTopic.confidenceGapScore, weights.confidenceGap),
            detail: `Your confidence was ${Math.round(confidenceGap)} points higher than your quiz score, which can signal false mastery.`
        });
    } else if (confidenceGap != null && confidenceGap <= -15) {
        factors.push({
            factor: `Underconfidence ${Math.round(confidenceGap)} pts`,
            impactWeight: "low",
            detail: "You scored better than you expected. A quick review should build confidence; no extra priority added."
        });
    }

    // 3. Exam urgency.
    if (daysUntilExam != null) {
        factors.push({
            factor: daysUntilExam === 0
                ? "Exam today"
                : `Exam in ${daysUntilExam} day${daysUntilExam === 1 ? "" : "s"}`,
            impactWeight: impact(rankedTopic.urgencyScore, weights.urgency),
            detail: rankedTopic.urgencyScore >= 0.8
                ? "The exam is very close, which strongly raises this topic's priority."
                : rankedTopic.urgencyScore > 0
                    ? "The exam is approaching, which raises this topic's priority."
                    : "The exam is far enough away that it does not add urgency yet."
        });
    }

    // 4. Difficulty.
    if (difficulty >= 4) {
        factors.push({
            factor: "Advanced topic",
            impactWeight: impact(rankedTopic.difficultyScore, weights.difficulty),
            detail: "Harder topics need more time to master, so they get a modest boost."
        });
    }

    // 5. Plan-level context.
    if (context.crammingMode) {
        factors.push({
            factor: "Cramming Mode",
            impactWeight: "medium",
            detail: "Exam is close: shorter focused blocks with regular breaks, aimed at the weakest material."
        });
    }

    return factors;
}

/**
 * One-sentence summary of why a topic sits where it does in the plan.
 */
export function summariseDecision(rankedTopic, rank, allocatedMinutes) {
    const strongest = [
        ["weak quiz results", rankedTopic.weaknessScore * SCHEDULER_CONFIG.priorityWeights.weakness],
        ["limited quiz data", rankedTopic.uncertaintyScore * SCHEDULER_CONFIG.priorityWeights.uncertainty],
        ["the upcoming exam", rankedTopic.urgencyScore * SCHEDULER_CONFIG.priorityWeights.urgency],
        ["topic difficulty", rankedTopic.difficultyScore * SCHEDULER_CONFIG.priorityWeights.difficulty],
        ["a confidence gap", (rankedTopic.confidenceGapScore ?? 0) * SCHEDULER_CONFIG.priorityWeights.confidenceGap]
    ].sort((a, b) => b[1] - a[1])[0][0];

    if (!allocatedMinutes) {
        return `${rankedTopic.topicName} is ranked #${rank} and deferred today; higher-priority topics used the available time.`;
    }

    return `${rankedTopic.topicName} is ranked #${rank} with ${allocatedMinutes} minutes, mainly because of ${strongest}.`;
}

export default { explainTopicPriority, summariseDecision };
