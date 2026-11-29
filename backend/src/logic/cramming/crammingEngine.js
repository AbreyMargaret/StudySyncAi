import { calculateUrgency } from './urgencyCalculator.js';

const urgencyRank = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export function buildCrammingPlan(tasks = []) {
  return tasks
    .map((task) => ({
      ...task,
      urgencyLevel: calculateUrgency(task),
      focusWindow: Math.min(90, Math.max(30, Number(task.estimatedHours ?? 1) * 25)),
    }))
    .sort((left, right) => {
      if (urgencyRank[right.urgencyLevel] !== urgencyRank[left.urgencyLevel]) {
        return urgencyRank[right.urgencyLevel] - urgencyRank[left.urgencyLevel];
      }
      return Number(right.priority ?? 0) - Number(left.priority ?? 0);
    })
    .map((task, index) => ({
      ...task,
      slot: index + 1,
    }));
}

export default { buildCrammingPlan };
