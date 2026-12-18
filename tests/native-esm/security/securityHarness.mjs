import { vi } from 'vitest';
import { installChromeRuntime } from '../utils/rootUtilsHarness.mjs';

export function installSavePageChrome(options = {}) {
  return installChromeRuntime({
    id: 'trusted-extension-id',
    activeTabs: [{ id: 123, url: 'https://example.com/native-security' }],
    syncData: { highlightContentStyle: 'COLOR_SYNC' },
    ...options,
  });
}

export function createSaveHandlerServices(overrides = {}) {
  const services = {
    notionService: {
      buildPageData: vi.fn(() => ({ pageData: { children: [] }, validBlocks: [] })),
      createPage: vi.fn(async () => ({
        success: true,
        pageId: 'notion-page-native',
        url: 'https://notion.so/notion-page-native',
      })),
      checkPageExists: vi.fn(async () => false),
      updateHighlightsSection: vi.fn(async () => ({ success: true })),
      refreshPageContent: vi.fn(async () => ({ success: true })),
    },
    storageService: {
      getConfig: vi.fn(async () => ({
        notionApiKey: 'trusted-storage-token',
        notionDataSourceId: 'data-source-native',
        notionDataSourceType: 'database',
      })),
      getSavedPageData: vi.fn(async () => null),
      setSavedPageData: vi.fn(async () => {}),
      setUrlAlias: vi.fn(async () => {}),
      removeSavedPageData: vi.fn(async () => {}),
      clearNotionStateWithRetry: vi.fn(async () => {}),
    },
    injectionService: {
      injectHighlighter: vi.fn(async () => {}),
      collectHighlights: vi.fn(async () => []),
      inject: vi.fn(async () => {}),
    },
    pageContentService: {
      extractContent: vi.fn(async () => ({
        extractionStatus: 'success',
        title: 'Native Security Page',
        blocks: [{ type: 'paragraph', paragraph: { rich_text: [] } }],
        siteIcon: null,
      })),
    },
    tabService: {
      resolveTabUrl: vi.fn(async (_tabId, url) => ({
        stableUrl: url,
        originalUrl: url,
        migrated: false,
        hasStableUrl: false,
      })),
      confirmRemotePageMissing: vi.fn(() => ({
        shouldDelete: false,
        deletionPending: false,
      })),
      resetRemotePageMissingState: vi.fn(() => ({
        shouldDelete: false,
        deletionPending: false,
      })),
      consumeDeletionConfirmation: vi.fn(() => ({
        shouldDelete: false,
        deletionPending: false,
      })),
    },
    migrationService: {
      migrateStorageKey: vi.fn(async () => false),
    },
    destinationProfileResolver: {
      resolveProfileForSave: vi.fn(async () => ({
        id: 'default',
        name: 'Default',
        notionDataSourceId: 'data-source-native',
        notionDataSourceType: 'database',
      })),
    },
  };

  return {
    ...services,
    ...overrides,
  };
}
