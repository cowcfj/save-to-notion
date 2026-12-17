import { vi } from 'vitest';

import { waitForDOMStability } from '../../../../scripts/highlighter/utils/domStability.js';

export async function resolveStableContainer(selector) {
  const stability = waitForDOMStability({
    containerSelector: selector,
    stabilityThresholdMs: 100,
  });

  vi.advanceTimersByTime(150);
  return stability;
}
