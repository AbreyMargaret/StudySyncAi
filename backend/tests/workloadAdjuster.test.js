import test from 'node:test';
import assert from 'node:assert/strict';

import { adjustWorkload } from '../src/logic/wellness/workloadAdjuster.js';

test('adjustWorkload prioritizes urgent tasks early', () => {
  const tasks = [
    { title: 'Review notes', duration: 3, priority: 2, urgency: 2 },
    { title: 'Submit assignment', duration: 5, priority: 5, urgency: 5 },
    { title: 'Light reading', duration: 2, priority: 1, urgency: 1 },
  ];

  const adjusted = adjustWorkload(tasks, { dailyHours: 6, energy: 1 });

  assert.equal(adjusted[0].title, 'Submit assignment');
  assert.ok(adjusted[0].recommendedSlot <= 3);
  assert.ok(adjusted.every((task) => task.adjustedHours > 0));
});
