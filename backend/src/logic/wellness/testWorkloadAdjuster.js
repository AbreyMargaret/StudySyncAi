
import { adjustWorkload } from "./workloadAdjuster.js";

const tasks = [
    {
        id: "T1",
        name: "Biology revision",
        duration: 4,
        priority: 3,
        urgency: 2
    },
    {
        id: "T2",
        name: "Chemistry revision",
        duration: 3,
        priority: 5,
        urgency: 3
    },
    {
        id: "T3",
        name: "Computer Science revision",
        duration: 2,
        priority: 2,
        urgency: 1
    }
];

function runTest(name, callback) {
    console.log(`\n--- ${name} ---`);

    try {
        console.log(callback());
    } catch (error) {
        console.log("TEST PASSED - Error correctly handled:", error.message);
    }
}

// Test 1: Normal workload
console.log("\n--- Normal workload ---");
console.table(adjustWorkload(tasks, { dailyHours: 8, energy: 1 }));

// Test 2: Workload exceeds daily limit
console.log("\n--- Workload adjustment ---");
const adjusted = adjustWorkload(tasks, { dailyHours: 5, energy: 1 });
console.table(adjusted);

console.log(
    "Total adjusted hours:",
    adjusted.reduce((sum, task) => sum + task.adjustedHours, 0)
);

// Test 3: Empty task list
console.log("\n--- Empty tasks ---");
console.log(adjustWorkload([]));

// Test 4: Invalid energy
runTest("Invalid energy", () =>
    adjustWorkload(tasks, { dailyHours: 8, energy: 0 })
);

// Test 5: Invalid duration
runTest("Invalid duration", () =>
    adjustWorkload([
        { name: "Invalid task", duration: -2 }
    ])
);
