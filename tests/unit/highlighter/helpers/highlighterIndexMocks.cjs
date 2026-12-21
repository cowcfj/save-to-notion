const path = require('node:path');

function createHighlighterGlobals(vi) {
  return {
    mockLogger: {
      log: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
      debug: vi.fn(),
    },
    mockChrome: {
      runtime: {
        onMessage: {
          addListener: vi.fn(),
          removeListener: vi.fn(),
        },
        sendMessage: vi.fn((_msg, callback) => {
          if (callback) {
            callback({});
          }
        }),
        lastError: null,
      },
    },
  };
}

function registerHighlighterMocks({ vi, mockManager, mockStorage }) {
  const managerModuleMock = {
    HighlightManager: vi.fn(
      class {
        constructor() {
          return mockManager;
        }
      }
    ),
  };
  const storageModuleMock = {
    HighlightStorage: vi.fn(
      class {
        constructor() {
          return mockStorage;
        }
      }
    ),
    RestoreManager: vi.fn(
      class {
        constructor() {
          return mockStorage;
        }
      }
    ),
  };
  const styleManagerModuleMock = {
    StyleManager: vi.fn(class {}),
  };
  const interactionModuleMock = {
    HighlightInteraction: vi.fn(class {}),
  };
  const migrationModuleMock = {
    HighlightMigration: vi.fn(class {}),
  };
  const toastModuleMock = {
    Toast: vi.fn(class {}),
  };
  const urlUtilsModuleMock = {
    normalizeUrl: vi.fn(url => url),
  };

  vi.doMock(
    path.resolve(__dirname, '../../../../scripts/highlighter/core/HighlightManager.js'),
    () => managerModuleMock
  );
  vi.doMock(
    path.resolve(__dirname, '../../../../scripts/highlighter/core/HighlightStorage.js'),
    () => storageModuleMock
  );
  vi.doMock(
    path.resolve(__dirname, '../../../../scripts/highlighter/core/StyleManager.js'),
    () => styleManagerModuleMock
  );
  vi.doMock(
    path.resolve(__dirname, '../../../../scripts/highlighter/core/HighlightInteraction.js'),
    () => interactionModuleMock
  );
  vi.doMock(
    path.resolve(__dirname, '../../../../scripts/highlighter/core/HighlightMigration.js'),
    () => migrationModuleMock
  );
  vi.doMock(
    path.resolve(__dirname, '../../../../scripts/highlighter/ui/Toast.js'),
    () => toastModuleMock
  );
  vi.doMock(
    path.resolve(__dirname, '../../../../scripts/utils/urlUtils.js'),
    () => urlUtilsModuleMock
  );
}

module.exports = { createHighlighterGlobals, registerHighlighterMocks };
