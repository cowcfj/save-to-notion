/*
 * @vitest-environment jsdom
 * @vitest-environment-options {"url": "https://example.com/"}
 *
 * TabService constructor tests
 */

import { vi } from 'vitest';
import {
  createTabService,
  loadedTabServiceModules,
  mockInjectionService,
  mockLogger,
  resetTabServiceTestState,
} from './tabServiceTestHarness.js';
import { DriveWriteCoordinator } from '../../../../scripts/background/services/DriveWriteCoordinator.js';

describe('TabService constructor', () => {
  let TabService = null;
  let Logger = null;
  let service = null;

  beforeEach(() => {
    ({ TabService, Logger } = loadedTabServiceModules);
    resetTabServiceTestState();
    service = createTabService();
  });

  describe('constructor', () => {
    it('should initialize with default options', async () => {
      const defaultService = new TabService();
      expect(defaultService.logger).toBe(Logger);
      expect(typeof defaultService.normalizeUrl).toBe('function');
      expect(typeof defaultService.getSavedPageData).toBe('function');

      // Call defaults to satisfy function coverage
      expect(defaultService.normalizeUrl('test')).toBe('test');
      expect(await defaultService.getSavedPageData()).toBeNull();
      expect(defaultService.isRestrictedUrl()).toBe(false);
      expect(defaultService.isRecoverableError()).toBe(false);
      expect(await defaultService.checkPageExists()).toBeNull();
      expect(await defaultService.getApiKey()).toBeNull();
      await expect(defaultService.clearPageState()).resolves.toBeUndefined();
      await expect(defaultService.setSavedPageData()).resolves.toBeUndefined();
    });

    it('should accept custom options', () => {
      expect(service.logger).toBe(mockLogger);
      expect(service.injectionService).toBe(mockInjectionService);
    });

    it('serializes direct URL alias writes with Drive restore operations', async () => {
      const coordinator = new DriveWriteCoordinator();
      const stableLegacyKey = 'highlights_https://stable.example/page';
      chrome.storage.local.get.mockResolvedValue({ [stableLegacyKey]: [] });
      const tabService = createTabService({
        driveWriteCoordinator: coordinator,
        onPageStateWrite: () => coordinator.noteWrite(),
      });
      let releaseRestore;
      const restore = coordinator.runExclusive(
        () =>
          new Promise(resolve => {
            releaseRestore = resolve;
          })
      );
      await Promise.resolve();

      const aliasWrite = tabService._persistUrlAliasIfNeeded(
        true,
        'https://example.com/page',
        'https://stable.example/page'
      );
      await Promise.resolve();
      expect(chrome.storage.local.set).not.toHaveBeenCalled();

      releaseRestore();
      await restore;
      await aliasWrite;
      expect(chrome.storage.local.set).toHaveBeenCalledWith({
        'url_alias:https://example.com/page': 'https://stable.example/page',
      });
      expect(coordinator.getRevision()).toBe(1);
    });

    it('serializes migrated highlight writes with Drive restore operations', async () => {
      const coordinator = new DriveWriteCoordinator();
      const injectHighlightRestore = vi.fn().mockResolvedValue(undefined);
      const tabService = createTabService({
        driveWriteCoordinator: coordinator,
        onPageStateWrite: () => coordinator.noteWrite(),
        injectionService: { ...mockInjectionService, injectHighlightRestore },
      });
      let releaseRestore;
      const restore = coordinator.runExclusive(
        () =>
          new Promise(resolve => {
            releaseRestore = resolve;
          })
      );
      await Promise.resolve();

      const migrationWrite = tabService._persistMigratedHighlights(7, 'highlights_test', []);
      await Promise.resolve();
      expect(chrome.storage.local.set).not.toHaveBeenCalled();

      releaseRestore();
      await restore;
      await migrationWrite;
      expect(chrome.storage.local.set).toHaveBeenCalledWith({ highlights_test: [] });
      expect(injectHighlightRestore).toHaveBeenCalledWith(7);
      expect(coordinator.getRevision()).toBe(1);
    });

    it('should forward options in fallback clearNotionStateWithRetry', async () => {
      const clearNotionState = vi
        .fn()
        .mockResolvedValue({ skipped: true, reason: 'pageId_mismatch' });
      const fallbackService = new TabService({ clearNotionState });
      const options = {
        source: 'TabService.test',
        expectedPageId: 'page-123',
      };

      const result = await fallbackService.clearNotionStateWithRetry(
        'https://example.com',
        options
      );

      expect(clearNotionState).toHaveBeenCalledWith('https://example.com', options);
      expect(result).toEqual({
        cleared: false,
        skipped: true,
        reason: 'pageId_mismatch',
        attempts: 1,
        recovered: false,
      });
    });

    it('should use the latest clearNotionState in fallback clearNotionStateWithRetry', async () => {
      const initialClearNotionState = vi.fn().mockResolvedValue({ cleared: true });
      const replacementClearNotionState = vi
        .fn()
        .mockResolvedValue({ skipped: true, reason: 'pageId_mismatch' });
      const fallbackService = new TabService({ clearNotionState: initialClearNotionState });
      const options = {
        source: 'TabService.test',
        expectedPageId: 'page-123',
      };

      fallbackService.clearNotionState = replacementClearNotionState;

      const result = await fallbackService.clearNotionStateWithRetry(
        'https://example.com',
        options
      );

      expect(initialClearNotionState).not.toHaveBeenCalled();
      expect(replacementClearNotionState).toHaveBeenCalledWith('https://example.com', options);
      expect(result).toEqual({
        cleared: false,
        skipped: true,
        reason: 'pageId_mismatch',
        attempts: 1,
        recovered: false,
      });
    });
  });
});
