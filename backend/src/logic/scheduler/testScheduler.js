
import { generateStudyPlan } from "./scheduler.js";

const topics = [
    {
        id: "TOP001",
        name: "Requirements Analysis",
        accuracy: 100,
        total: 2,
        difficulty: 2,
        daysUntilExam: 14
    },
    {
        id: "TOP002",
        name: "System Modeling",
        accuracy: 0,
        total: 2,
        difficulty: 5,
        daysUntilExam: 3
    },
    {
        id: "TOP003",
        name: "Software Design",
        accuracy: 50,
        total: 2,
        difficulty: 3,
        daysUntilExam: 7
    }
];

function runTest(name, input) {
    console.log(`\n--- ${name} ---`);

    try {
        const result = generateStudyPlan(input);

        console.log("TEST SUCCESSFUL");
        console.log("Summary:", result.summary);

        console.table(
            result.sessions.map(session => ({
                ID: session.sessionId,
                Topic: session.topicName ?? "BREAK",
                Type: session.type,
                Duration: session.durationMinutes
            }))
        );

        return result;
    } catch (error) {
        console.error("TEST FAILED:", error.message);
        return null;
    }
}

// Test 1: Cramming Mode.
runTest("CRAMMING MODE", {
    availableMinutes: 120,
    energyLevel: "moderate",
    includeBreaks: true,
    crammingMode: true,
    topics
});

// Test 2: Wellness and normal scheduling.
runTest("WELLNESS TEST", {
    availableMinutes: 120,
    energyLevel: "moderate",
    includeBreaks: true,
    crammingMode: false,
    topics
});

// Test 3: Breaks disabled.
runTest("NO BREAKS TEST", {
    availableMinutes: 120,
    energyLevel: "moderate",
    includeBreaks: false,
    crammingMode: false,
    topics
});

// Test 4: Automatic Cramming Mode.
runTest("AUTOMATIC CRAMMING MODE", {
    availableMinutes: 120,
    energyLevel: "moderate",
    includeBreaks: true,
    topics
});

// Test 5: Automatic Cramming Mode stays disabled.
runTest("NORMAL MODE AUTOMATIC DETECTION", {
    availableMinutes: 120,
    energyLevel: "moderate",
    includeBreaks: true,
    topics: topics.map(topic => ({
        ...topic,
        daysUntilExam: 14
    }))
});
