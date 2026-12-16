import { builtinEnvironments } from 'vitest/runtime';

const bridgeKey = Symbol.for('notion-chrome.backgroundVmContext');

export function createBackgroundVmEnvironment(baseEnvironment = builtinEnvironments.jsdom) {
  return {
    name: 'background-vm',
    viteEnvironment: 'client',
    async setupVM(options = {}) {
      let vmEnv = null;
      let host = null;
      let previousBridge;
      let bridgeInstalled = false;
      let active = false;

      const teardown = async () => {
        try {
          if (bridgeInstalled && host) {
            if (previousBridge) {
              Object.defineProperty(host, bridgeKey, previousBridge);
            } else {
              delete host[bridgeKey];
            }
          }
        } finally {
          active = false;
          bridgeInstalled = false;
          if (vmEnv) {
            const current = vmEnv;
            vmEnv = null;
            await current.teardown?.();
          }
        }
      };

      try {
        vmEnv = await baseEnvironment.setupVM(options);
        const context = vmEnv.getVmContext();
        host = context;
        previousBridge = Object.getOwnPropertyDescriptor(host, bridgeKey);
        active = true;
        Object.defineProperty(host, bridgeKey, {
          configurable: true,
          enumerable: false,
          writable: false,
          value: () => (active ? (vmEnv?.getVmContext?.() ?? null) : null),
        });
        bridgeInstalled = true;
        return {
          getVmContext: () => (active ? (vmEnv?.getVmContext?.() ?? null) : null),
          teardown,
        };
      } catch (error) {
        try {
          await teardown();
        } catch {
          // 清理失敗不得遮蔽原始 setup 錯誤。
        }
        throw error;
      }
    },
    async setup(global, options) {
      return baseEnvironment.setup(global, options);
    },
  };
}

export default createBackgroundVmEnvironment();
