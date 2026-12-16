import { vi } from 'vitest';

/**
 * Chrome API Mock - 模擬 Chrome Extension API 供 Vitest 測試使用
 *
 * 【使用方式】
 * - 已由 tests/vitest.setup.mjs 在 DOM 測試環境自動載入至 globalThis.chrome
 * - 每個測試前由 setup 的 beforeEach 透過 _reset() 自動還原所有方法、預設實作與儲存資料
 *
 * 【預設狀態】
 * - chrome.runtime.lastError：預設 undefined（無錯誤）
 * - chrome.runtime.id：'mock-extension-id'
 * - storage.local / storage.sync / storage.session 均支援 string、array、null/undefined 與 { key: defaultValue } 讀取
 *
 * 【重設方式】
 * - _reset()：完整還原所有 namespace 屬性、預設 vi.fn 實作、runtime 預設狀態與儲存資料
 * - _clearStorage()：僅清除 storage 資料並重設 mockTabIdCounter
 *
 * 【契約說明】
 * - 為維持與既有 tests/mocks/chrome.cjs 及現有 339 支測試套件的行為等價，
 *   callback 維持同步觸發並同時回傳 resolved Promise，store 維持淺層物件賦值語意。
 */

function clearObjectStore(store) {
  for (const key of Object.keys(store)) {
    delete store[key];
  }
}

function resolveWithCallback(result, callback) {
  if (typeof callback === 'function') {
    callback(result);
  }
  return Promise.resolve(result);
}

function readStorageKeys(store, keys) {
  const result = {};
  if (typeof keys === 'string') {
    if (store[keys] !== undefined) {
      result[keys] = store[keys];
    }
    return result;
  }
  if (Array.isArray(keys)) {
    for (const key of keys) {
      if (store[key] !== undefined) {
        result[key] = store[key];
      }
    }
    return result;
  }
  if (keys === null || keys === undefined) {
    Object.assign(result, store);
    return result;
  }
  if (typeof keys === 'object') {
    for (const [key, defaultValue] of Object.entries(keys)) {
      result[key] = store[key] === undefined ? defaultValue : store[key];
    }
  }
  return result;
}

export function createChromeMock() {
  const localStorageData = {};
  const syncStorageData = {};
  const sessionStorageData = {};
  let mockTabIdCounter = 1000;

  const managedMocks = [];
  const managedObjects = [];

  function createMockFn(defaultImpl) {
    const mockFn = defaultImpl ? vi.fn(defaultImpl) : vi.fn();
    managedMocks.push({ mockFn, defaultImpl });
    return mockFn;
  }

  function trackObject(obj) {
    managedObjects.push({ target: obj, entries: Object.entries(obj) });
    return obj;
  }

  function createListenerApi({ includeHasListener = false } = {}) {
    const api = {
      addListener: createMockFn(),
      removeListener: createMockFn(),
    };
    if (includeHasListener) {
      api.hasListener = createMockFn();
    }
    return trackObject(api);
  }

  function createStorageArea(store, { includeGetBytesInUse = false } = {}) {
    const area = {
      get: createMockFn((keys, callback) =>
        resolveWithCallback(readStorageKeys(store, keys), callback)
      ),
      set: createMockFn((items, callback) => {
        Object.assign(store, items);
        if (typeof callback === 'function') {
          callback();
        }
        return Promise.resolve();
      }),
      remove: createMockFn((keys, callback) => {
        const keysArray = Array.isArray(keys) ? keys : [keys];
        for (const key of keysArray) {
          delete store[key];
        }
        if (typeof callback === 'function') {
          callback();
        }
        return Promise.resolve();
      }),
      clear: createMockFn(callback => {
        clearObjectStore(store);
        if (typeof callback === 'function') {
          callback();
        }
        return Promise.resolve();
      }),
    };

    if (includeGetBytesInUse) {
      area.getBytesInUse = createMockFn((keys, callback) =>
        resolveWithCallback(JSON.stringify(store).length, callback)
      );
    }

    return trackObject(area);
  }

  function clearStorage() {
    clearObjectStore(localStorageData);
    clearObjectStore(syncStorageData);
    clearObjectStore(sessionStorageData);
    mockTabIdCounter = 1000;
  }

  function resetAll() {
    clearStorage();
    for (const { mockFn, defaultImpl } of managedMocks) {
      mockFn.mockReset();
      if (defaultImpl) {
        mockFn.mockImplementation(defaultImpl);
      }
    }
    for (const { target, entries } of managedObjects) {
      const allowedKeys = new Set(entries.map(([key]) => key));
      for (const key of Object.keys(target)) {
        if (!allowedKeys.has(key)) {
          delete target[key];
        }
      }
      for (const [key, value] of entries) {
        target[key] = value;
      }
    }
  }

  const chrome = trackObject({
    storage: trackObject({
      local: createStorageArea(localStorageData, { includeGetBytesInUse: true }),
      sync: createStorageArea(syncStorageData),
      session: createStorageArea(sessionStorageData),
      onChanged: createListenerApi({ includeHasListener: true }),
    }),

    runtime: trackObject({
      lastError: undefined,
      sendMessage: createMockFn((message, callback) =>
        resolveWithCallback({ success: true }, callback)
      ),
      onMessage: createListenerApi({ includeHasListener: true }),
      onInstalled: createListenerApi(),
      onConnect: createListenerApi(),
      getURL: createMockFn(path => `chrome-extension://mock-id/${path}`),
      getManifest: createMockFn(() => ({
        version: '2.7.3',
        name: 'Notion Smart Clipper',
      })),
      id: 'mock-extension-id',
    }),

    tabs: trackObject({
      get: createMockFn((tabId, callback) =>
        resolveWithCallback({ id: tabId, status: 'complete' }, callback)
      ),
      query: createMockFn((queryInfo, callback) =>
        resolveWithCallback(
          [
            {
              id: 1,
              url: 'https://example.com/article',
              title: 'Test Article',
              active: true,
            },
          ],
          callback
        )
      ),
      sendMessage: createMockFn((tabId, message, callback) =>
        resolveWithCallback({ success: true }, callback)
      ),
      create: createMockFn((createProperties, callback) =>
        resolveWithCallback({ id: mockTabIdCounter++, ...createProperties }, callback)
      ),
      onUpdated: createListenerApi(),
      onActivated: createListenerApi(),
      onRemoved: createListenerApi(),
    }),

    windows: trackObject({
      create: createMockFn((createProperties, callback) =>
        resolveWithCallback({ id: ++mockTabIdCounter, ...createProperties }, callback)
      ),
    }),

    scripting: trackObject({
      executeScript: createMockFn((injection, callback) =>
        resolveWithCallback([{ result: 5 }], callback)
      ),
    }),

    action: trackObject({
      setBadgeText: createMockFn((details, callback) => {
        if (typeof callback === 'function') {
          callback();
        }
        return Promise.resolve();
      }),
      setBadgeBackgroundColor: createMockFn((details, callback) => {
        if (typeof callback === 'function') {
          callback();
        }
        return Promise.resolve();
      }),
    }),

    sidePanel: trackObject({
      setOptions: createMockFn(() => Promise.resolve()),
      setPanelBehavior: createMockFn(() => Promise.resolve()),
      open: createMockFn(() => Promise.resolve()),
    }),

    alarms: trackObject({
      create: createMockFn(() => Promise.resolve()),
      clear: createMockFn(() => Promise.resolve(true)),
      get: createMockFn(() => Promise.resolve(null)),
      getAll: createMockFn(() => Promise.resolve([])),
      clearAll: createMockFn(() => Promise.resolve(true)),
      onAlarm: createListenerApi({ includeHasListener: true }),
    }),

    notifications: trackObject({
      create: createMockFn((id, options, callback) =>
        resolveWithCallback(id || 'mock-notification-id', callback)
      ),
      clear: createMockFn((id, callback) => resolveWithCallback(true, callback)),
      onClicked: createListenerApi(),
      onClosed: createListenerApi(),
    }),

    /** 輔助方法：清理儲存資料（測試用） */
    _clearStorage: clearStorage,

    /** 輔助方法：完整還原所有方法、預設實作與儲存資料（測試隔離用） */
    _reset: resetAll,

    /** 輔助方法：取得儲存資料（測試用） */
    _getStorage: () => ({
      local: { ...localStorageData },
      sync: { ...syncStorageData },
      session: { ...sessionStorageData },
    }),
  });

  return chrome;
}

const chrome = createChromeMock();

export default chrome;
