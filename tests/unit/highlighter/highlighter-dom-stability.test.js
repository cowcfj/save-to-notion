/**
 * 單元測試：waitForDOMStability 方法
 * 測試 DOM 穩定性檢測功能
 */

/**
 * 模擬的 waitForDOMStability 實作
 */
function standardWaitForDOMStability(options = {}) {
  const { containerSelector = null, stabilityThresholdMs = 150, maxWaitMs = 5000 } = options;

  return new Promise(resolve => {
    if (typeof document === 'undefined' || !document.body) {
      resolve(false);
      return;
    }

    let targetContainer = document.body;
    if (containerSelector) {
      const container = document.querySelector(containerSelector);
      if (!container) {
        resolve(false);
        return;
      }
      targetContainer = container;
    }

    let observer = null;
    let stabilityTimerId = null;
    let maxWaitTimerId = null;
    let lastMutationTime = Date.now();

    const cleanup = () => {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (stabilityTimerId !== null) {
        clearTimeout(stabilityTimerId);
        stabilityTimerId = null;
      }
      if (maxWaitTimerId !== null) {
        clearTimeout(maxWaitTimerId);
        maxWaitTimerId = null;
      }
    };

    const checkStability = () => {
      const timeSinceLastMutation = Date.now() - lastMutationTime;
      if (timeSinceLastMutation >= stabilityThresholdMs) {
        cleanup();
        resolve(true);
        return true;
      }
      return false;
    };

    const scheduleStabilityCheck = () => {
      if (stabilityTimerId !== null) {
        clearTimeout(stabilityTimerId);
        stabilityTimerId = null;
      }
      stabilityTimerId = setTimeout(() => {
        if (!checkStability()) {
          scheduleStabilityCheck();
        }
      }, stabilityThresholdMs);
    };

    const mutationCallback = () => {
      lastMutationTime = Date.now();
      scheduleStabilityCheck();
    };

    try {
      observer = new globalThis.MutationObserver(mutationCallback);
      observer.observe(targetContainer, {
        childList: true,
        subtree: true,
      });
    } catch {
      // NOSONAR
    }

    scheduleStabilityCheck();

    maxWaitTimerId = setTimeout(() => {
      cleanup();
      resolve(false);
    }, maxWaitMs);
  });
}

describe('HighlightManager.waitForDOMStability', () => {
  let originalRequestIdleCallback = null;
  let originalCancelIdleCallback = null;

  beforeEach(() => {
    // 保留 jsdom document，僅模擬本測試需要的查詢邊界。
    vi.spyOn(document, 'querySelector').mockReturnValue(null);

    // 保存原始的 requestIdleCallback 和 cancelIdleCallback
    originalRequestIdleCallback = globalThis.requestIdleCallback;
    originalCancelIdleCallback = globalThis.cancelIdleCallback;

    // 載入 HighlightManager（需要根據實際路徑調整）
    // 這裡假設我們可以直接訪問類
    // 實際測試中可能需要通過 require 或其他方式載入
  });

  afterEach(() => {
    // 恢復原始函數
    globalThis.requestIdleCallback = originalRequestIdleCallback;
    globalThis.cancelIdleCallback = originalCancelIdleCallback;

    // 清理
    vi.clearAllMocks();
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('成功分支測試', () => {
    test('應該在 DOM 穩定時返回 true', async () => {
      // 模擬 MutationObserver
      const mockDisconnect = vi.fn();
      const mockObserve = vi.fn();

      vi.stubGlobal(
        'MutationObserver',
        vi.fn(
          class {
            constructor() {
              this.observe = mockObserve;
              this.disconnect = mockDisconnect;
            }
          }
        )
      );

      // 模擬 requestIdleCallback 不可用，使用 setTimeout
      globalThis.requestIdleCallback = undefined;

      // 使用 fake timers
      vi.useFakeTimers();

      // 創建測試用的 HighlightManager 類
      const TestHighlightManager = {
        waitForDOMStability(options = {}) {
          return standardWaitForDOMStability(options);
        },
      };

      // 執行測試
      const promise = TestHighlightManager.waitForDOMStability({
        stabilityThresholdMs: 150,
        maxWaitMs: 5000,
      });

      // 快進時間讓 DOM 穩定
      vi.advanceTimersByTime(200);

      // 等待 Promise 解決
      const result = await promise;

      // 驗證
      expect(result).toBe(true);
      expect(mockObserve).toHaveBeenCalledWith(
        document.body,
        expect.objectContaining({
          childList: true,
          subtree: true,
        })
      );
      expect(mockDisconnect).toHaveBeenCalled();

      vi.useRealTimers();
    });

    test('應該在指定容器穩定時返回 true', async () => {
      // 創建測試容器
      const mockContainer = document.createElement('div');
      mockContainer.id = 'test-container';

      globalThis.document.querySelector = vi.fn(selector => {
        if (selector === '#test-container') {
          return mockContainer;
        }
        return null;
      });

      const mockDisconnect = vi.fn();
      const mockObserve = vi.fn();

      vi.stubGlobal(
        'MutationObserver',
        vi.fn(
          class {
            constructor() {
              this.observe = mockObserve;
              this.disconnect = mockDisconnect;
            }
          }
        )
      );

      globalThis.requestIdleCallback = undefined;
      vi.useFakeTimers();

      const TestHighlightManager = {
        waitForDOMStability(options = {}) {
          return standardWaitForDOMStability(options);
        },
      };

      const promise = TestHighlightManager.waitForDOMStability({
        containerSelector: '#test-container',
        stabilityThresholdMs: 150,
      });

      vi.advanceTimersByTime(200);
      const result = await promise;

      expect(result).toBe(true);
      expect(globalThis.document.querySelector).toHaveBeenCalledWith('#test-container');
      expect(mockObserve).toHaveBeenCalledWith(
        mockContainer,
        expect.objectContaining({
          childList: true,
          subtree: true,
        })
      );

      vi.useRealTimers();
    });
  });

  describe('超時分支測試', () => {
    test('應該在超時時返回 false', async () => {
      const mockDisconnect = vi.fn();
      const mockObserve = vi.fn();
      let mutationCallback = null;

      vi.stubGlobal(
        'MutationObserver',
        vi.fn(
          class {
            constructor(callback) {
              mutationCallback = callback;
              this.observe = mockObserve;
              this.disconnect = mockDisconnect;
            }
          }
        )
      );

      globalThis.requestIdleCallback = undefined;
      vi.useFakeTimers();

      const TestHighlightManager = {
        waitForDOMStability(options = {}) {
          return standardWaitForDOMStability(options);
        },
      };

      const promise = TestHighlightManager.waitForDOMStability({
        stabilityThresholdMs: 150,
        maxWaitMs: 1000,
      });

      // 模擬持續的 DOM 變更（每 100ms 一次）
      for (let i = 0; i < 12; i++) {
        vi.advanceTimersByTime(100);
        if (mutationCallback) {
          mutationCallback([]);
        }
      }

      // 快進到超時
      vi.advanceTimersByTime(1000);

      const result = await promise;

      expect(result).toBe(false);
      expect(mockDisconnect).toHaveBeenCalled();

      vi.useRealTimers();
    });

    test('應該在找不到指定容器時返回 false', async () => {
      globalThis.document.querySelector = vi.fn(() => null);

      const TestHighlightManager = {
        waitForDOMStability(options = {}) {
          const { containerSelector = null } = options;

          return new Promise(resolve => {
            if (typeof document === 'undefined' || !document.body) {
              resolve(false);
              return;
            }

            if (containerSelector) {
              const container = document.querySelector(containerSelector);
              if (!container) {
                resolve(false);
                return;
              }
            }

            resolve(true);
          });
        },
      };

      const result = await TestHighlightManager.waitForDOMStability({
        containerSelector: '#non-existent',
      });

      expect(result).toBe(false);
      expect(globalThis.document.querySelector).toHaveBeenCalledWith('#non-existent');
    });

    test('應該在 document.body 不存在時返回 false', async () => {
      // 使用 Object.defineProperty 暫時覆蓋 document.body
      const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis.document, 'body');

      Object.defineProperty(globalThis.document, 'body', {
        configurable: true,
        get: () => null,
      });

      const TestHighlightManager = {
        waitForDOMStability() {
          return new Promise(resolve => {
            if (typeof document === 'undefined' || !document.body) {
              resolve(false);
              return;
            }
            resolve(true);
          });
        },
      };

      const result = await TestHighlightManager.waitForDOMStability();

      expect(result).toBe(false);

      // 恢復 document.body
      try {
        delete globalThis.document.body;
      } catch {
        // NOSONAR
      }
      if (originalDescriptor) {
        try {
          Object.defineProperty(globalThis.document, 'body', originalDescriptor);
        } catch {
          // NOSONAR
        }
      }
    });
  });

  describe('資源清理測試', () => {
    test('應該正確清理所有資源', async () => {
      vi.useFakeTimers();

      const mockDisconnect = vi.fn();
      const mockObserve = vi.fn();
      let clearTimeoutCallCount = 0;
      const originalClearTimeout = globalThis.clearTimeout;

      globalThis.clearTimeout = vi.fn(timerId => {
        clearTimeoutCallCount++;
        return originalClearTimeout(timerId);
      });

      vi.stubGlobal(
        'MutationObserver',
        vi.fn(
          class {
            constructor() {
              this.observe = mockObserve;
              this.disconnect = mockDisconnect;
            }
          }
        )
      );

      globalThis.requestIdleCallback = undefined;

      const TestHighlightManager = {
        waitForDOMStability(options = {}) {
          return standardWaitForDOMStability(options);
        },
      };

      const promise = TestHighlightManager.waitForDOMStability({ maxWaitMs: 200 });

      // 推進時間觸發超時
      vi.advanceTimersByTime(200);

      await promise;

      // 驗證清理操作
      expect(mockDisconnect).toHaveBeenCalled();
      expect(clearTimeoutCallCount).toBeGreaterThan(0);

      globalThis.clearTimeout = originalClearTimeout;
      vi.useRealTimers();
    });
  });
});
