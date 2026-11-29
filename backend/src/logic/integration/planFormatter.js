
import { explainTopicPriority } from "../scheduler/explainer.js";

/**
 * Converts scheduler sessions into the app's StudyPlan / StudyTask shape
 * (StudySyncAI-App/src/types/studysync.ts) so the frontend can render
 * backend plans without any mapping of its own.
 */

const BREAK_TITLE = "Rest & recovery break";
const BREAK_DESCRIPTION =
    "Step away from the screen, hydrate, and let what you just studied settle.";

/**
 * "HH:MM" → minutes since midnight.
 */
export function parseClockTime(value) {
    if (typeof value !== "string" || !/^\d{2}:\d{2}$/.test(value)) {
        throw new Error("Start time must be in HH:MM format.");
    }

    const [hours, minutes] = value.split(":").map(Number);

    if (hours > 23 || minutes > 59) {
        throw new Error("Start time must be a real time of day.");
    }

    return hours * 60 + minutes;
}

export function formatClockTime(totalMinutes) {
    const dayMinutes = 24 * 60;
    const normalised = ((totalMinutes % dayMinutes) + dayMinutes) % dayMinutes;
    const hours = Math.floor(normalised / 60);
    const minutes = normalised % 60;

    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/**
 * Engine priority (≈0–1.15) → app priority (0–100).
 */
export function toDisplayPriority(priorityScore) {
    return Math.min(100, Math.round(Number(priorityScore ?? 0) * 100));
}

/**
 * Builds StudyTask[] from generateSessions() output.
 *
 * rankedById: Map<topicId, rankedTopic> for priority and explanations.
 * explanationContextFor(topicId): extra context for explainTopicPriority.
 * taskOverrides: Map<sourceTaskId, { title, description, rescueNote }>
 *   used by Study Rescue to keep the original task wording.
 */
export function sessionsToTasks(sessions, {
    idPrefix,
    startTime = "09:00",
    rankedById = new Map(),
    explanationContextFor = () => ({}),
    taskOverrides = new Map(),
    breakFactor
}) {
    let cursor = parseClockTime(startTime);
    let lastSubjectId = "";
    const explanationCache = new Map();

    return sessions.map(session => {
        const startTimeLabel = formatClockTime(cursor);
        cursor += session.durationMinutes;

        if (session.type === "break") {
            return {
                id: `${idPrefix}-${session.sessionId}`,
                subjectId: lastSubjectId,
                title: BREAK_TITLE,
                description: BREAK_DESCRIPTION,
                taskType: "break",
                startTimeLabel,
                durationMinutes: session.durationMinutes,
                originalDurationMinutes: session.durationMinutes,
                priorityScore: 0,
                status: "scheduled",
                explanationFactors: [
                    breakFactor ?? {
                        factor: "Sustainable pacing",
                        impactWeight: "medium",
                        detail: `A ${session.durationMinutes}-minute break keeps focus high and prevents burnout.`
                    }
                ]
            };
        }

        const ranked = rankedById.get(session.topicId);
        const override = taskOverrides.get(session.sourceTaskId);
        lastSubjectId = session.subjectId ?? ranked?.subjectId ?? lastSubjectId;

        if (ranked && !explanationCache.has(session.topicId)) {
            explanationCache.set(
                session.topicId,
                explainTopicPriority(ranked, explanationContextFor(session.topicId))
            );
        }

        const task = {
            id: `${idPrefix}-${session.sessionId}`,
            subjectId: lastSubjectId,
            topicId: session.topicId ?? undefined,
            title: override?.title ?? session.topicName,
            description: override?.description ?? session.activity,
            taskType: "study",
            startTimeLabel,
            durationMinutes: session.durationMinutes,
            originalDurationMinutes: session.durationMinutes,
            priorityScore: override?.priorityScore ??
                toDisplayPriority(ranked?.priorityScore),
            status: "scheduled",
            explanationFactors: override?.explanationFactors ??
                explanationCache.get(session.topicId) ?? []
        };

        if (override?.rescueNote) {
            task.rescueNote = override.rescueNote;
        }

        return task;
    });
}

/**
 * Wraps tasks and engine summary into a StudyPlan.
 */
export function buildStudyPlan({
    planId,
    studentId,
    generatedAt,
    targetExamDate,
    summary,
    energyLevel,
    intensity,
    advisoryNotice,
    rescueApplied = false,
    tasks
}) {
    return {
        id: planId,
        studentId,
        generatedAt,
        targetExamDate: targetExamDate ?? "",
        availableMinutes: summary.availableMinutes,
        allocatedStudyMinutes: summary.totalStudyMinutes,
        allocatedBreakMinutes: summary.totalBreakMinutes,
        crammingMode: Boolean(summary.crammingMode),
        rescueApplied,
        energyLevelUsed: energyLevel,
        intensityUsed: intensity,
        advisoryNotice,
        tasks
    };
}

export default {
    parseClockTime,
    formatClockTime,
    toDisplayPriority,
    sessionsToTasks,
    buildStudyPlan
};
