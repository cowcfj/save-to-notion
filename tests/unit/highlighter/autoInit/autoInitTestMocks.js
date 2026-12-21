import { vi } from 'vitest';

export function createAutoInitLoggerMock() {
  return {
    debugEnabled: false,
    success: vi.fn(),
    start: vi.fn(),
    ready: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    log: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    getBuffer: vi.fn(() => []),
    addLogToBuffer: vi.fn(),
  };
}
