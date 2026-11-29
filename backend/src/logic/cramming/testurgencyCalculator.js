
import { calculateUrgency } from "./urgencyCalculator.js";

const tests = [
    {
        name: "Critical task",
        task: {
            priority: 5,
            urgency: 5,
            deadlineHours: 2,
            complexity: 5
        }
    },
    {
        name: "High urgency task",
        task: {
            priority: 3,
            urgency: 3,
            deadlineHours: 12,
            complexity: 3
        }
    },
    {
        name: "Low urgency task",
        task: {
            priority: 1,
            urgency: 1,
            deadlineHours: 48,
            complexity: 1
        }
    },
    {
        name: "Default values",
        task: {}
    }
];

for (const test of tests) {
    console.log(
        test.name,
        "=>",
        calculateUrgency(test.task)
    );
}
