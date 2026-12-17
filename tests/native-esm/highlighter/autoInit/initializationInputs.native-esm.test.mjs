import { beforeEach, describe, expect, vi, test } from 'vitest';

const loggerMock = {
  warn: vi.fn(),
  debug: vi.fn(),
  info: vi.fn(),
  error: vi.fn(),
  log: vi.fn(),
};

await vi.doMock('../../../../scripts/utils/Logger.js', () => ({
  default: loggerMock,
}));

const { fetchHighlighterSettings, fetchPageStatus, resolveStyleMode } =
  await import('../../../../scripts/highlighter/autoInit/initializationInputs.js');

describe('initializationInputs native ESM mocking', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('resolveStyleMode uses mocked Logger for invalid style', () => {
    expect(resolveStyleMode({ highlightStyle: 'invalid-style' })).toBe('background');

    expect(loggerMock.warn).toHaveBeenCalledWith(
      '[Highlighter] highlightStyle 設定值無效',
      expect.objectContaining({
        action: 'initializeExtension',
        value: 'invalid-style',
      })
    );
  });

  test('fetch helpers keep async behavior under native ESM', async () => {
    const pageStatus = { isSaved: true, stableUrl: 'https://example.com' };
    const sendMessage = vi.fn().mockResolvedValue(pageStatus);
    const get = vi.fn().mockResolvedValue({ highlightStyle: 'background' });

    await expect(
      fetchPageStatus({
        globalScope: { chrome: { runtime: { sendMessage } } },
      })
    ).resolves.toBe(pageStatus);

    await expect(
      fetchHighlighterSettings({
        globalScope: { chrome: { storage: { sync: { get } } } },
      })
    ).resolves.toEqual({ highlightStyle: 'background' });
  });
});
