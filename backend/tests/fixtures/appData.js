// Sample data in the app's shared types (StudySyncAI-App/src/types/studysync.ts).

export const TODAY = "2026-11-27";

export const subjects = [
    { id: "s-phys", name: "Physics", examDate: "2026-12-01", targetMastery: 80 },
    { id: "s-calc", name: "Calculus", examDate: "2026-12-20", targetMastery: 75 }
];

export const topics = [
    { id: "t-kin", subjectId: "s-phys", title: "Kinematics", difficulty: "intermediate" },
    { id: "t-thermo", subjectId: "s-phys", title: "Thermodynamics", difficulty: "advanced" },
    { id: "t-lim", subjectId: "s-calc", title: "Limits", difficulty: "introductory" },
    { id: "t-int", subjectId: "s-calc", title: "Integrals", difficulty: "advanced" }
];

export const performances = [
    { topicId: "t-kin", attemptsCount: 3, latestAccuracy: 85, averageAccuracy: 80, latestConfidenceGap: -5 },
    { topicId: "t-thermo", attemptsCount: 1, latestAccuracy: 40, averageAccuracy: 40, latestConfidenceGap: 35 },
    { topicId: "t-lim", attemptsCount: 2, latestAccuracy: 90, averageAccuracy: 88, latestConfidenceGap: 0 }
    // t-int has no attempts yet.
];

export const wellnessCheckIn = {
    energyLevel: "moderate",
    preferredIntensity: "balanced",
    availableMinutesToday: 120,
    preferredBlockMinutes: 25,
    breakMinutesPerBlock: 5
};

export function planRequest(overrides = {}) {
    return {
        studentId: "stu-demo",
        today: TODAY,
        subjects,
        topics,
        performances,
        wellnessCheckIn,
        startTime: "18:00",
        ...overrides
    };
}

export function fixedDeps() {
    let counter = 0;

    return {
        now: () => new Date("2026-11-27T10:00:00Z"),
        newId: () => `test${++counter}`
    };
}

// Engine-level topics (scheduler input), as in testScheduler.js.
export const engineTopics = [
    { id: "TOP001", name: "Requirements Analysis", accuracy: 100, total: 2, difficulty: 2, daysUntilExam: 14 },
    { id: "TOP002", name: "System Modeling", accuracy: 0, total: 2, difficulty: 5, daysUntilExam: 3 },
    { id: "TOP003", name: "Software Design", accuracy: 50, total: 2, difficulty: 3, daysUntilExam: 7 }
];
