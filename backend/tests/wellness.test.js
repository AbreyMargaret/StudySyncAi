import test from 'node:test';
import assert from 'node:assert/strict';

import { calculateBreaks } from '../src/logic/wellness/breakCalculator.js';

test('calculateBreaks recommends realistic rest intervals', () => {
  const breakMinutes = calculateBreaks(120, 2);

  assert.ok(breakMinutes >= 5);
  assert.ok(breakMinutes <= 15);
});
