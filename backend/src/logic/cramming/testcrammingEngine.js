
import { buildCrammingPlan } from "./crammingEngine.js";

const tasks = [
    {
        id: "T1",
        name: "Biology revision",
        priority: 2,
        urgency: 2,
        deadlineHours: 48,
        complexity: 2,
        estimatedHours: 2
    },
    {
        id: "T2",
        name: "Chemistry revision",
        priority: 5,
        urgency: 5,
        deadlineHours: 2,
        complexity: 5,
        estimatedHours: 3
    },
    {
        id: "T3",
        name: "Computer Science revision",
        priority: 3,
        urgency: 3,
        deadlineHours: 12,
        complexity: 3,
        estimatedHours: 1
    }
];

console.log("--- Cramming Engine Test ---");

const plan = buildCrammingPlan(tasks);

console.table(
    plan.map(task => ({
        Name: task.name,
        Urgency: task.urgencyLevel,
        Priority: task.priority,
        FocusWindow: task.focusWindow,
        Slot: task.slot
    }))
);

console.log(
    "Original numeric urgency preserved:",
    typeof plan[0].urgency === "number"
);

console.log(
    "Correct slot ordering:",
    plan.every((task, index) => task.slot === index + 1)
);
