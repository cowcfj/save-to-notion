import { vi } from 'vitest';

export function installHighlightApiMocks() {
  globalThis.CSS = {
    highlights: {
      set: vi.fn(),
      get: vi.fn(),
      delete: vi.fn(),
      clear: vi.fn(),
    },
  };

  globalThis.Highlight = vi.fn(
    class {
      constructor() {
        this.add = vi.fn();
        this.delete = vi.fn();
        this.clear = vi.fn();
      }
    }
  );
  globalThis.Highlight.toString = () => 'function Highlight() { [native code] }';
}
