import { describe, expect, it } from 'vitest';
import { DriveWriteCoordinator } from '../../../../scripts/background/services/DriveWriteCoordinator.js';

describe('DriveWriteCoordinator', () => {
  it('runs operations in FIFO order and releases the queue after a rejection', async () => {
    const coordinator = new DriveWriteCoordinator();
    const order = [];
    let releaseFirst;
    const first = coordinator.runExclusive(async () => {
      order.push('first:start');
      await new Promise(resolve => {
        releaseFirst = resolve;
      });
      order.push('first:end');
    });
    const second = coordinator.runExclusive(async () => {
      order.push('second');
      throw new Error('operation failed');
    });
    const third = coordinator.runExclusive(async () => {
      order.push('third');
      return 'done';
    });

    await Promise.resolve();
    expect(order).toEqual(['first:start']);
    releaseFirst();
    await first;
    await expect(second).rejects.toThrow('operation failed');
    await expect(third).resolves.toBe('done');
    expect(order).toEqual(['first:start', 'first:end', 'second', 'third']);
  });
});
