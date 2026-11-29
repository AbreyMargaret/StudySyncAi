
/**
 * Integration contract: Quiz module (Abrey) → Scheduler (Maximilian).
 *
 * Converts the app's shared types (StudySyncAI-App/src/types/studysync.ts)
 * into the topic objects that generateStudyPlan() expects.
 *
 * Input:
 *   subjects:     Subject[]          { id, name, examDate: "YYYY-MM-DD", targetMastery,
 *                                      archivedAt? (archived subjects are skipped) }
 *   topics:       Topic[]            { id, subjectId, title, difficulty, estimatedStudyMinutes }
 *   performances: TopicPerformance[] { topicId, attemptsCount, latestAccuracy,
 *                                      averageAccuracy, latestConfidenceGap }
 *   options:      { today?: "YYYY-MM-DD", targetExamDate?: "YYYY-MM-DD" }
 *
 * Output:
 *   { schedulerTopics: SchedulerTopic[], excludedTopics: { topicId, title, reason }[] }
 *
 *   SchedulerTopic = { id, name, subjectId, accuracy (0–100), total,
 *                      difficulty (1–5), daysUntilExam, confidenceGap | null,
 *                      assessed: boolean }
 */

export const LIMITS = {
    maxSubjects: 50,
    // Keeps the 5-scenario simulator well inside the Workers CPU limit.
    maxTopics: 100
};

// Topic difficulty labels → the scheduler's 1–5 scale.
const DIFFICULTY_SCALE = {
    introductory: 1,
    intermediate: 3,
    advanced: 5
};

// Accuracy assumed for topics with no quiz attempts yet. Their low
// attempt count already raises the uncertainty score.
const UNASSESSED_ACCURACY = 50;

// How much the latest quiz counts versus the running average.
const LATEST_ACCURACY_WEIGHT = 0.7;

const DAY_MS = 24 * 60 * 60 * 1000;

export function buildSchedulerTopics({
    subjects,
    topics,
    performances = [],
    options = {}
}) {
    // Step 1: Validate collections.
    if (!Array.isArray(subjects) || subjects.length === 0) {
        throw new Error("At least one subject is required.");
    }

    if (!Array.isArray(topics) || topics.length === 0) {
        throw new Error("At least one topic is required.");
    }

    if (!Array.isArray(performances)) {
        throw new Error("Performances must be an array.");
    }

    if (subjects.length > LIMITS.maxSubjects) {
        throw new Error(`No more than ${LIMITS.maxSubjects} subjects are supported.`);
    }

    if (topics.length > LIMITS.maxTopics) {
        throw new Error(`No more than ${LIMITS.maxTopics} topics are supported.`);
    }

    const today = parseDate(options.today ?? todayIso(), "Today");
    const targetDate = options.targetExamDate
        ? parseDate(options.targetExamDate, "Target exam date")
        : null;

    const subjectsById = new Map();

    subjects.forEach(subject => {
        if (!subject || typeof subject.id !== "string" || !subject.id) {
            throw new Error("Each subject needs an id.");
        }

        subjectsById.set(subject.id, subject);
    });

    const performanceByTopic = new Map();

    performances.forEach(performance => {
        if (performance && typeof performance.topicId === "string") {
            performanceByTopic.set(performance.topicId, performance);
        }
    });

    // Step 2: Convert each topic.
    const schedulerTopics = [];
    const excludedTopics = [];

    topics.forEach(topic => {
        if (!topic || typeof topic.id !== "string" || !topic.id) {
            throw new Error("Each topic needs an id.");
        }

        const title = String(topic.title ?? "").trim() || topic.id;
        const subject = subjectsById.get(topic.subjectId);

        if (!subject) {
            excludedTopics.push({
                topicId: topic.id,
                title,
                reason: "Topic's subject was not found."
            });
            return;
        }

        // Archived subjects stay in history but are not studied.
        if (subject.archivedAt) {
            excludedTopics.push({
                topicId: topic.id,
                title,
                reason: "Subject is archived."
            });
            return;
        }

        // Exam date: the subject's exam, or the selected target date
        // if that comes first.
        const subjectExam = subject.examDate
            ? parseDate(subject.examDate, `Exam date for ${subject.name ?? subject.id}`)
            : null;

        const examDates = [subjectExam, targetDate].filter(Boolean);
        const examDate = examDates.length
            ? new Date(Math.min(...examDates.map(date => date.getTime())))
            : null;

        const daysUntilExam = examDate
            ? Math.round((examDate - today) / DAY_MS)
            : null;

        if (daysUntilExam !== null && daysUntilExam < 0) {
            excludedTopics.push({
                topicId: topic.id,
                title,
                reason: "Exam date has already passed."
            });
            return;
        }

        const difficulty = DIFFICULTY_SCALE[topic.difficulty] ?? 3;
        const performance = performanceByTopic.get(topic.id);
        const { accuracy, total, assessed } = readAccuracy(performance);

        const gap = performance?.latestConfidenceGap;
        const confidenceGap = assessed && Number.isFinite(gap)
            ? clamp(gap, -100, 100)
            : null;

        schedulerTopics.push({
            id: topic.id,
            name: title,
            subjectId: subject.id,
            subjectName: subject.name ?? subject.id,
            accuracy,
            total,
            difficulty,
            daysUntilExam,
            confidenceGap,
            assessed,
            targetMastery: Number.isFinite(subject.targetMastery)
                ? subject.targetMastery
                : null
        });
    });

    return { schedulerTopics, excludedTopics };
}

function readAccuracy(performance) {
    const latest = performance?.latestAccuracy;
    const average = performance?.averageAccuracy;
    const attempts = Number(performance?.attemptsCount ?? 0);

    const hasLatest = Number.isFinite(latest);
    const hasAverage = Number.isFinite(average);

    if (!hasLatest && !hasAverage) {
        return { accuracy: UNASSESSED_ACCURACY, total: 0, assessed: false };
    }

    const blended = hasLatest && hasAverage
        ? latest * LATEST_ACCURACY_WEIGHT +
            average * (1 - LATEST_ACCURACY_WEIGHT)
        : hasLatest ? latest : average;

    return {
        accuracy: Math.round(clamp(blended, 0, 100)),
        total: Number.isFinite(attempts) && attempts > 0
            ? Math.round(attempts)
            : 1,
        assessed: true
    };
}

function parseDate(value, label) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new Error(`${label} must be a date in YYYY-MM-DD format.`);
    }

    // UTC midnight so day differences ignore time zones.
    const date = new Date(`${value}T00:00:00Z`);

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
    ) {
        throw new Error(`${label} is not a real calendar date.`);
    }

    return date;
}

function todayIso() {
    return new Date().toISOString().slice(0, 10);
}

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

export default { buildSchedulerTopics };
