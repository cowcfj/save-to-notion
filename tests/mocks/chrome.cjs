/**
 * Chrome API Mock - 模擬 Chrome Extension API 供測試使用
 *
 * 【設計目標】
 * 提供與真實 Chrome Extension API 相容的 mock，支援單元測試中的常見操作。
 *
 * 【使用約定】
 * - 所有 storage API 同時支援 callback 與 Promise 形式（與 Chrome API 一致）
 * - runtime.lastError 預設為 undefined，測試需自行覆寫模擬錯誤情境
 * - 跨測試共享狀態：storage.local、storage.sync、mockTabIdCounter
 *
 * 【覆寫方式】
 * - chrome.runtime.sendMessage.mockImplementation(...) 或直接指派覆寫
 * - 例：chrome.runtime.getManifest.mockReturnValue({...})
 * - 例：chrome.runtime.lastError = { message: '...' }
 *
 * 【重設方式】
 * - _clearStorage()：清除所有 storage 的資料
 * - vi.clearAllMocks()（Vitest）
 *
 * 【不適用情境】
 * - 需要精確控制 storage 回傳順序或延遲時 → 在單測自建 mock
 * - 需要模擬多種 runtime.lastError 組合時 → 在單測自建 narrow mock
 */

// ========== 內部狀態（跨測試共享）==========
const createMockFunction = globalThis.__testMockFunction ?? globalThis.jest?.fn;
if (typeof createMockFunction !== 'function') {
  throw new TypeError('Chrome mock requires Jest or Vitest mock functions.');
}

const localStorageData = {};
const syncStorageData = {};
const sessionStorageData = {};
let mockTabIdCounter = 1000;

/** @type {import('../').ChromeMock} */
const chrome = {
  storage: {
    /** storage.local - 支援 callback 與 Promise 雙模式 */
    local: {
      get: createMockFunction((keys, callback) => {
        const result = {};
        if (typeof keys === 'string') {
          if (localStorageData[keys] !== undefined) {
            result[keys] = localStorageData[keys];
          }
        } else if (Array.isArray(keys)) {
          keys.forEach(key => {
            if (localStorageData[key] !== undefined) {
              result[key] = localStorageData[key];
            }
          });
        } else if (keys === null || keys === undefined) {
          Object.assign(result, localStorageData);
        }
        if (callback) {
          callback(result);
        }
        return Promise.resolve(result);
      }),
      set: createMockFunction((items, callback) => {
        Object.assign(localStorageData, items);
        if (callback) {
          callback();
        }
        return Promise.resolve();
      }),
      remove: createMockFunction((keys, callback) => {
        const keysArray = Array.isArray(keys) ? keys : [keys];
        keysArray.forEach(key => {
          delete localStorageData[key];
        });
        if (callback) {
          callback();
        }
        return Promise.resolve();
      }),
      clear: createMockFunction(callback => {
        Object.keys(localStorageData).forEach(key => {
          delete localStorageData[key];
        });
        if (callback) {
          callback();
        }
        return Promise.resolve();
      }),
      getBytesInUse: createMockFunction((keys, callback) => {
        const size = JSON.stringify(localStorageData).length;
        if (callback) {
          callback(size);
        }
        return Promise.resolve(size);
      }),
    },
    sync: {
      get: createMockFunction((keys, callback) => {
        const result = {};
        if (typeof keys === 'string') {
          if (syncStorageData[keys] !== undefined) {
            result[keys] = syncStorageData[keys];
          }
        } else if (Array.isArray(keys)) {
          keys.forEach(key => {
            if (syncStorageData[key] !== undefined) {
              result[key] = syncStorageData[key];
            }
          });
        } else if (keys === null || keys === undefined) {
          Object.assign(result, syncStorageData);
        } else if (typeof keys === 'object') {
          Object.entries(keys).forEach(([key, defaultValue]) => {
            result[key] = syncStorageData[key] === undefined ? defaultValue : syncStorageData[key];
          });
        }
        if (callback) {
          callback(result);
        }
        return Promise.resolve(result);
      }),
      set: createMockFunction((items, callback) => {
        Object.assign(syncStorageData, items);
        if (callback) {
          callback();
        }
        return Promise.resolve();
      }),
      remove: createMockFunction((keys, callback) => {
        const keysArray = Array.isArray(keys) ? keys : [keys];
        keysArray.forEach(key => {
          delete syncStorageData[key];
        });
        if (callback) {
          callback();
        }
        return Promise.resolve();
      }),
      clear: createMockFunction(callback => {
        Object.keys(syncStorageData).forEach(key => {
          delete syncStorageData[key];
        });
        if (callback) {
          callback();
        }
        return Promise.resolve();
      }),
    },
    session: {
      get: createMockFunction((keys, callback) => {
        const result = {};
        if (typeof keys === 'string') {
          if (sessionStorageData[keys] !== undefined) {
            result[keys] = sessionStorageData[keys];
          }
        } else if (Array.isArray(keys)) {
          keys.forEach(key => {
            if (sessionStorageData[key] !== undefined) {
              result[key] = sessionStorageData[key];
            }
          });
        } else if (keys === null || keys === undefined) {
          Object.assign(result, sessionStorageData);
        } else if (typeof keys === 'object') {
          Object.entries(keys).forEach(([key, defaultValue]) => {
            result[key] =
              sessionStorageData[key] === undefined ? defaultValue : sessionStorageData[key];
          });
        }
        if (callback) {
          callback(result);
        }
        return Promise.resolve(result);
      }),
      set: createMockFunction((items, callback) => {
        Object.assign(sessionStorageData, items);
        if (callback) {
          callback();
        }
        return Promise.resolve();
      }),
      remove: createMockFunction((keys, callback) => {
        const keysArray = Array.isArray(keys) ? keys : [keys];
        keysArray.forEach(key => {
          delete sessionStorageData[key];
        });
        if (callback) {
          callback();
        }
        return Promise.resolve();
      }),
      clear: createMockFunction(callback => {
        Object.keys(sessionStorageData).forEach(key => {
          delete sessionStorageData[key];
        });
        if (callback) {
          callback();
        }
        return Promise.resolve();
      }),
    },
    onChanged: {
      addListener: createMockFunction(),
      removeListener: createMockFunction(),
      hasListener: createMockFunction(),
    },
  },

  /** runtime - 注意：lastError 預設為 undefined，需自行覆寫模擬錯誤 */
  runtime: {
    /** @type {{message: string}|undefined} 錯誤物件，預設 undefined */
    lastError: undefined,
    /** sendMessage - 支援 callback 與 Promise 雙模式 */
    sendMessage: createMockFunction((message, callback) => {
      if (callback) {
        callback({ success: true });
      }
      return Promise.resolve({ success: true });
    }),
    onMessage: {
      addListener: createMockFunction(),
      removeListener: createMockFunction(),
      hasListener: createMockFunction(),
    },
    onInstalled: {
      addListener: createMockFunction(),
      removeListener: createMockFunction(),
    },
    onConnect: {
      addListener: createMockFunction(),
      removeListener: createMockFunction(),
    },
    getURL: createMockFunction(path => `chrome-extension://mock-id/${path}`),
    getManifest: createMockFunction(() => ({
      version: '2.7.3',
      name: 'Notion Smart Clipper',
    })),
    id: 'mock-extension-id',
  },

  tabs: {
    get: createMockFunction((tabId, callback) => {
      const tab = { id: tabId, status: 'complete' };
      if (callback) {
        callback(tab);
      }
      return Promise.resolve(tab);
    }),
    query: createMockFunction((queryInfo, callback) => {
      const tabs = [
        {
          id: 1,
          url: 'https://example.com',
          title: 'Example',
          active: true,
        },
      ];
      if (callback) {
        callback(tabs);
      }
      return Promise.resolve(tabs);
    }),
    sendMessage: createMockFunction((tabId, message, callback) => {
      if (callback) {
        callback({ success: true });
      }
      return Promise.resolve({ success: true });
    }),
    create: createMockFunction((createProperties, callback) => {
      const tab = {
        id: mockTabIdCounter++,
        ...createProperties,
      };
      if (callback) {
        callback(tab);
      }
      return Promise.resolve(tab);
    }),
    onUpdated: {
      addListener: createMockFunction(),
      removeListener: createMockFunction(),
    },
    onActivated: {
      addListener: createMockFunction(),
      removeListener: createMockFunction(),
    },
    onRemoved: {
      addListener: createMockFunction(),
      removeListener: createMockFunction(),
    },
  },

  windows: {
    create: createMockFunction((createProperties, callback) => {
      const win = {
        id: ++mockTabIdCounter,
        ...createProperties,
      };
      if (callback) {
        callback(win);
      }
      return Promise.resolve(win);
    }),
  },

  scripting: {
    executeScript: createMockFunction((injection, callback) => {
      const results = [{ result: 5 }]; // 預設模擬清除 5 個標記
      if (callback) {
        callback(results);
      }
      return Promise.resolve(results);
    }),
  },

  action: {
    setBadgeText: createMockFunction((details, callback) => {
      if (callback) {
        callback();
      }
      return Promise.resolve();
    }),
    setBadgeBackgroundColor: createMockFunction((details, callback) => {
      if (callback) {
        callback();
      }
      return Promise.resolve();
    }),
  },

  sidePanel: {
    setOptions: createMockFunction(() => Promise.resolve()),
    setPanelBehavior: createMockFunction(() => Promise.resolve()),
    open: createMockFunction(() => Promise.resolve()),
  },

  alarms: {
    create: createMockFunction(() => Promise.resolve()),
    clear: createMockFunction(() => Promise.resolve(true)),
    get: createMockFunction(() => Promise.resolve(null)),
    getAll: createMockFunction(() => Promise.resolve([])),
    clearAll: createMockFunction(() => Promise.resolve(true)),
    onAlarm: {
      addListener: createMockFunction(),
      removeListener: createMockFunction(),
      hasListener: createMockFunction(),
    },
  },

  notifications: {
    create: createMockFunction((id, options, callback) => {
      if (callback) {
        callback(id || 'mock-notification-id');
      }
      return Promise.resolve(id || 'mock-notification-id');
    }),
    clear: createMockFunction((id, callback) => {
      if (callback) {
        callback(true);
      }
      return Promise.resolve(true);
    }),
    onClicked: { addListener: createMockFunction(), removeListener: createMockFunction() },
    onClosed: { addListener: createMockFunction(), removeListener: createMockFunction() },
  },

  /** 輔助方法：清理儲存資料（測試用） */
  /** @returns {void} */
  _clearStorage: () => {
    Object.keys(localStorageData).forEach(key => {
      delete localStorageData[key];
    });
    Object.keys(syncStorageData).forEach(key => {
      delete syncStorageData[key];
    });
    Object.keys(sessionStorageData).forEach(key => {
      delete sessionStorageData[key];
    });
    mockTabIdCounter = 1000;
  },

  /** 輔助方法：取得儲存資料（測試用） */
  /** @returns {{local: object, sync: object, session: object}} */
  _getStorage: () => ({
    local: { ...localStorageData },
    sync: { ...syncStorageData },
    session: { ...sessionStorageData },
  }),
};

globalThis.chrome = chrome;

module.exports = chrome;
