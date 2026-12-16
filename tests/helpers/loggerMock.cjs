function createLoggerMock(overrides = {}) {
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
    ...overrides,
  };
}

function clearLoggerMock(loggerMock) {
  Object.values(loggerMock).forEach(value => {
    if (vi.isMockFunction(value)) {
      value.mockClear();
    }
  });
}

function restoreGlobalLogger(originalLogger) {
  if (originalLogger === undefined) {
    delete globalThis.Logger;
  } else {
    globalThis.Logger = originalLogger;
  }
}

function installGlobalLoggerMock(overrides = {}) {
  const originalLogger = globalThis.Logger;
  const loggerMock = createLoggerMock(overrides);

  globalThis.Logger = loggerMock;

  beforeEach(() => {
    clearLoggerMock(loggerMock);
    globalThis.Logger = loggerMock;
  });

  afterAll(() => {
    restoreGlobalLogger(originalLogger);
  });

  return loggerMock;
}

module.exports = {
  clearLoggerMock,
  createLoggerMock,
  installGlobalLoggerMock,
  restoreGlobalLogger,
};
