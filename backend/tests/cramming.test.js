import test from 'node:test';
import assert from 'node:assert/strict';

import { buildCrammingPlan } from '../src/logic/cramming/crammingEngine.js';

test('buildCrammingPlan orders the most urgent tasks first', () => {
  const tasks = [
    { title: 'Revision', priority: 2, urgency: 2, deadlineHours: 12, complexity: 3, estimatedHours: 2 },
    { title: 'Exam prep', priority: 5, urgency: 5, deadlineHours: 2, complexity: 5, estimatedHours: 4 },
    { title: 'Reading', priority: 1, urgency: 1, deadlineHours: 48, complexity: 1, estimatedHours: 1 },
  ];

  const plan = buildCrammingPlan(tasks);

  assert.equal(plan[0].title, 'Exam prep');
  assert.equal(plan[0].slot, 1);
  assert.ok(plan.every((task) => Number.isFinite(task.focusWindow)));
});
