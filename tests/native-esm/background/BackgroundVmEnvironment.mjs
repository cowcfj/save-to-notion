import { TestEnvironment } from 'jest-environment-jsdom';

const bridgeKey = Symbol.for('notion-chrome.backgroundVmContext');

export default class BackgroundVmEnvironment extends TestEnvironment {
  async setup() {
    try {
      await super.setup();
      this.previousBridge = Object.getOwnPropertyDescriptor(this.global, bridgeKey);
      Object.defineProperty(this.global, bridgeKey, {
        configurable: true,
        enumerable: false,
        writable: false,
        value: () => this.getVmContext(),
      });
      this.bridgeInstalled = true;
    } catch (error) {
      try {
        await this.teardown();
      } catch {
        // 清理失敗不得遮蔽原始 setup 錯誤。
      }
      throw error;
    }
  }

  async teardown() {
    try {
      if (this.bridgeInstalled && this.global) {
        if (this.previousBridge) {
          Object.defineProperty(this.global, bridgeKey, this.previousBridge);
        } else {
          delete this.global[bridgeKey];
        }
      }
    } finally {
      this.bridgeInstalled = false;
      await super.teardown();
    }
  }
}
