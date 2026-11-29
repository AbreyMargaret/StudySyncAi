import { adjustWorkload } from './workloadAdjuster.js';
import { calculateBreaks } from './breakCalculator.js';

export function processWellness(tasks = [], options = {}) {
  const workload = adjustWorkload(tasks, options);
  const totalWorkMinutes = workload.reduce((sum, task) => sum + Number(task.duration ?? 0) * 60, 0);

  return {
    workload,
    suggestedBreakMinutes: calculateBreaks(totalWorkMinutes, Number(options.focusLevel ?? 1)),
  };
}

export default { processWellness };
