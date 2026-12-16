import { vi } from 'vitest';

/**
 * Chrome API Mock - 模擬 Chrome Extension API 供 Vitest 測試使用
 *
 * 【使用方式】
 * - 已由 tests/vitest.setup.mjs 在 DOM 測試環境自動載入至 globalThis.chrome
 * - 每個測試前由 setup 的 beforeEach 透過 _clearStorage() 自動重設儲存資料
 *
 * 【預設狀態】
 * - chrome.runtime.lastError：預設 undefined（無錯誤）
 * - chrome.runtime.id：'mock-extension-id'
 * - 跨測試共享狀態：storage.local、storage.sync、storage.session、mockTabIdCounter
 *
 * 【覆寫方式】
 * - vi.fn().mockImplementation() 或直接指派覆寫
 * - 例：chrome.runtime.getManifest.mockReturnValue({...})
 * - 例：chrome.runtime.lastError = { message: '...' }
 *
 * 【重設方式】
 * - _clearStorage()：清除所有 storage 的資料並重設 mockTabIdCounter
 * - vi.clearAllMocks()（Vitest 內建）
 *
 * 【不適用情境】
 * - 需要精確控制 storage 回傳順序或延遲時 → 在單測自建 mock
 * - 需要獨立模組環境時 → 搭配 vi.resetModules() 與動態 import()
 */

// ========== 內部狀態（跨測試共享）==========
const localStorageData = {};
const syncStorageData = {};
const sessionStorageData = {};
let mockTabIdCounter = 1000;

function clearObjectStore(store) {
  Object.keys(store).forEach(key => {
    delete store[key];
  });
}

function createStorageArea(
  store,
  { includeGetBytesInUse = false, supportsObjectDefaults = false } = {}
) {
  const area = {
    get: vi.fn((keys, callback) => {
      const result = {};
      if (typeof keys === 'string') {
        if (store[keys] !== undefined) {
          result[keys] = store[keys];
        }
      } else if (Array.isArray(keys)) {
        keys.forEach(key => {
          if (store[key] !== undefined) {
            result[key] = store[key];
          }
        });
      } else if (keys === null || keys === undefined) {
        Object.assign(result, store);
      } else if (supportsObjectDefaults && typeof keys === 'object') {
        Object.entries(keys).forEach(([key, defaultValue]) => {
          result[key] = store[key] === undefined ? defaultValue : store[key];
        });
      }
      if (callback) {
        callback(result);
      }
      return Promise.resolve(result);
    }),
    set: vi.fn((items, callback) => {
      Object.assign(store, items);
      if (callback) {
        callback();
      }
      return Promise.resolve();
    }),
    remove: vi.fn((keys, callback) => {
      const keysArray = Array.isArray(keys) ? keys : [keys];
      keysArray.forEach(key => {
        delete store[key];
      });
      if (callback) {
        callback();
      }
      return Promise.resolve();
    }),
    clear: vi.fn(callback => {
      clearObjectStore(store);
      if (callback) {
        callback();
      }
      return Promise.resolve();
    }),
  };

  if (includeGetBytesInUse) {
    area.getBytesInUse = vi.fn((keys, callback) => {
      const size = JSON.stringify(store).length;
      if (callback) {
        callback(size);
      }
      return Promise.resolve(size);
    });
  }

  return area;
}

/** @type {import('../').ChromeMock} */
const chrome = {
  storage: {
    /** storage.local - 支援 callback 與 Promise 雙模式 */
    local: createStorageArea(localStorageData, {
      includeGetBytesInUse: true,
      supportsObjectDefaults: false,
    }),
    sync: createStorageArea(syncStorageData, {
      supportsObjectDefaults: true,
    }),
    session: createStorageArea(sessionStorageData, {
      supportsObjectDefaults: true,
    }),
    onChanged: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
      hasListener: vi.fn(),
    },
  },

  /** runtime - 注意：lastError 預設為 undefined，需自行覆寫模擬錯誤 */
  runtime: {
    /** @type {{message: string}|undefined} 錯誤物件，預設 undefined */
    lastError: undefined,
    /** sendMessage - 支援 callback 與 Promise 雙模式 */
    sendMessage: vi.fn((message, callback) => {
      if (callback) {
        callback({ success: true });
      }
      return Promise.resolve({ success: true });
    }),
    onMessage: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
      hasListener: vi.fn(),
    },
    onInstalled: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
    onConnect: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
    getURL: vi.fn(path => `chrome-extension://mock-id/${path}`),
    getManifest: vi.fn(() => ({
      version: '2.7.3',
      name: 'Notion Smart Clipper',
    })),
    id: 'mock-extension-id',
  },

  tabs: {
    get: vi.fn((tabId, callback) => {
      const tab = { id: tabId, status: 'complete' };
      if (callback) {
        callback(tab);
      }
      return Promise.resolve(tab);
    }),
    query: vi.fn((queryInfo, callback) => {
      const tabs = [
        {
          id: 1,
          url: 'https://example.com/article',
          title: 'Test Article',
          active: true,
        },
      ];
      if (callback) {
        callback(tabs);
      }
      return Promise.resolve(tabs);
    }),
    sendMessage: vi.fn((tabId, message, callback) => {
      if (callback) {
        callback({ success: true });
      }
      return Promise.resolve({ success: true });
    }),
    create: vi.fn((createProperties, callback) => {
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
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
    onActivated: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
    onRemoved: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
  },

  windows: {
    create: vi.fn((createProperties, callback) => {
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
    executeScript: vi.fn((injection, callback) => {
      const results = [{ result: 5 }]; // 預設模擬清除 5 個標記
      if (callback) {
        callback(results);
      }
      return Promise.resolve(results);
    }),
  },

  action: {
    setBadgeText: vi.fn((details, callback) => {
      if (callback) {
        callback();
      }
      return Promise.resolve();
    }),
    setBadgeBackgroundColor: vi.fn((details, callback) => {
      if (callback) {
        callback();
      }
      return Promise.resolve();
    }),
  },

  sidePanel: {
    setOptions: vi.fn(() => Promise.resolve()),
    setPanelBehavior: vi.fn(() => Promise.resolve()),
    open: vi.fn(() => Promise.resolve()),
  },

  alarms: {
    create: vi.fn(() => Promise.resolve()),
    clear: vi.fn(() => Promise.resolve(true)),
    get: vi.fn(() => Promise.resolve(null)),
    getAll: vi.fn(() => Promise.resolve([])),
    clearAll: vi.fn(() => Promise.resolve(true)),
    onAlarm: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
      hasListener: vi.fn(),
    },
  },

  notifications: {
    create: vi.fn((id, options, callback) => {
      if (callback) {
        callback(id || 'mock-notification-id');
      }
      return Promise.resolve(id || 'mock-notification-id');
    }),
    clear: vi.fn((id, callback) => {
      if (callback) {
        callback(true);
      }
      return Promise.resolve(true);
    }),
    onClicked: { addListener: vi.fn(), removeListener: vi.fn() },
    onClosed: { addListener: vi.fn(), removeListener: vi.fn() },
  },

  /** 輔助方法：清理儲存資料（測試用） */
  /** @returns {void} */
  _clearStorage: () => {
    clearObjectStore(localStorageData);
    clearObjectStore(syncStorageData);
    clearObjectStore(sessionStorageData);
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

export default chrome;
