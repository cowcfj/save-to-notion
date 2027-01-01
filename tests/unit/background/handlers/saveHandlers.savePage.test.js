/**
 * @vitest-environment jsdom
 */

import { ERROR_MESSAGES } from '../../../../scripts/config/shared/messages.js';
import { StorageService } from '../../../../scripts/background/services/StorageService.js';
import {
  createStorageServiceHarness,
  mockStorageLookup,
} from '../../../helpers/storageServiceTestHarness.js';
import {
  createSaveHandlersTestContext,
  getActiveNotionToken,
  isRestrictedInjectionUrl,
  replaceSaveHandlers,
  setupDefaultActionMocks,
  validateInternalRequest,
  validSender,
} from './saveHandlers.shared.js';
import {
  buildDestinationProfile,
  buildCreatePageResult,
  buildSavedPageState,
} from './saveHandlersTestHarness.js';

describe('saveHandlers savePage', () => {
  const context = createSaveHandlersTestContext();

  beforeEach(() => {
    setupDefaultActionMocks(context.mockServices);
  });

  test('savePage: 新頁面應創建成功', async () => {
    const sendResponse = vi.fn();
    context.mockServices.storageService.getSavedPageData.mockResolvedValue(null); // No saved data
    context.mockServices.notionService.createPage.mockResolvedValue({
      success: true,
      pageId: 'new-page-id',
      url: 'https://notion.so/new-page',
    });

    await context.handlers.savePage({}, validSender, sendResponse);

    expect(context.mockServices.storageService.getConfig).toHaveBeenCalled();
    expect(context.mockServices.injectionService.injectHighlighter).toHaveBeenCalled();
    expect(context.mockServices.pageContentService.extractContent).toHaveBeenCalled();
    expect(context.mockServices.notionService.createPage).toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        created: true,
        destinationProfileId: 'default',
        destinationProfileName: 'Default',
      })
    );
    expect(context.mockServices.storageService.setSavedPageData).toHaveBeenCalledWith(
      'https://example.com',
      expect.objectContaining({ destinationProfileId: 'default' })
    );
  });

  test.each([
    'https://www.notion.so/recovered-page-0123456789abcdef0123456789abcdef',
    'https://www.notion.so/recovered-page-01234567-89AB-CDEF-0123-456789ABCDEF/',
  ])('recovery bind: 匹配時只寫本機 mapping，不呼叫 Notion API (%s)', async notionPageUrl => {
    getActiveNotionToken.mockResolvedValue({ token: null });
    const service = usePageStorage();
    const services = context.mockServices;
    const savedData = {
      notionPageId: 'previous-page',
      notionUrl: 'https://www.notion.so/previous-page',
      title: 'Source page',
      lastVerifiedAt: 123,
      destinationProfileId: 'previous-local-profile',
      managedOperationId: 'pending-operation',
      managedOperationProfileId: 'managed-target',
    };
    await service.setSavedPageData('https://example.com', savedData);
    const reply = vi.fn();

    await context.handlers.recoverLegacyManagedSave(
      {
        mode: 'bind',
        stableUrl: 'https://example.com',
        operationId: 'pending-operation',
        targetProfileId: 'managed-target',
        profileId: 'default',
        notionPageUrl,
      },
      validSender,
      reply
    );

    expect(reply).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        notionPageId: '0123456789abcdef0123456789abcdef',
        destinationProfileId: 'default',
      })
    );
    expect(await service.getSavedPageData('https://example.com')).not.toHaveProperty(
      'managedOperationId'
    );
    expect(getActiveNotionToken).not.toHaveBeenCalled();
    const recoveredData = await service.getSavedPageData('https://example.com');
    expect(recoveredData.lastVerifiedAt).toBeNull();
    expect(services.notionService.createPage).not.toHaveBeenCalled();
    expect(services.notionService.refreshPageContent).not.toHaveBeenCalled();
    expect(services.notionService.updateHighlightsSection).not.toHaveBeenCalled();
  });

  test('recovery bind: stale operation identity must not mutate local state', async () => {
    const service = usePageStorage();
    const services = context.mockServices;
    await service.setSavedPageData('https://example.com', {
      managedOperationId: 'newer-operation',
      managedOperationProfileId: 'managed-target',
      destinationProfileId: 'default',
    });
    const reply = vi.fn();

    await context.handlers.recoverLegacyManagedSave(
      {
        mode: 'bind',
        stableUrl: 'https://example.com',
        operationId: 'stale-operation',
        targetProfileId: 'managed-target',
        profileId: 'default',
        notionPageUrl: 'https://www.notion.so/recovered-page-0123456789abcdef0123456789abcdef',
      },
      validSender,
      reply
    );

    expect(reply).toHaveBeenCalledWith(
      expect.objectContaining({ success: false, errorCode: 'LEGACY_MANAGED_SAVE_STALE' })
    );
    expect(await service.getSavedPageData('https://example.com')).toMatchObject({
      managedOperationId: 'newer-operation',
      managedOperationProfileId: 'managed-target',
    });
    expect(services.notionService.createPage).not.toHaveBeenCalled();
  });

  test('recovery create: concurrent confirmations serialize per URL and clear only the matching marker', async () => {
    const service = usePageStorage();
    const services = context.mockServices;
    await service.setSavedPageData('https://example.com', {
      managedOperationId: 'pending-operation',
      managedOperationProfileId: 'managed-target',
      destinationProfileId: 'default',
    });

    let resolveCreate;
    services.notionService.createPage.mockImplementation(
      () =>
        new Promise(resolve => {
          resolveCreate = resolve;
        })
    );
    const request = {
      mode: 'create',
      acknowledgeDuplicateRisk: true,
      stableUrl: 'https://example.com',
      operationId: 'pending-operation',
      targetProfileId: 'managed-target',
      profileId: 'default',
    };
    const firstReply = vi.fn();
    const secondReply = vi.fn();
    const recover = context.handlers.recoverLegacyManagedSave;
    const first = recover(request, validSender, firstReply);
    await vi.waitFor(() => expect(services.notionService.createPage).toHaveBeenCalledTimes(1));
    const second = recover(request, validSender, secondReply);

    resolveCreate({
      success: true,
      pageId: 'created-page',
      url: 'https://www.notion.so/created-page',
    });
    await Promise.all([first, second]);

    expect(services.notionService.createPage).toHaveBeenCalledTimes(1);
    expect(firstReply).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
    expect(secondReply).toHaveBeenCalledWith(
      expect.objectContaining({ success: false, errorCode: 'LEGACY_MANAGED_SAVE_STALE' })
    );
    expect(await service.getSavedPageData('https://example.com')).toMatchObject({
      notionPageId: 'created-page',
      destinationProfileId: 'default',
    });
    expect(await service.getSavedPageData('https://example.com')).not.toHaveProperty(
      'managedOperationId'
    );
  });

  test('recovery create: failed direct create preserves the pending operation marker', async () => {
    const service = usePageStorage();
    const services = context.mockServices;
    await service.setSavedPageData('https://example.com', {
      managedOperationId: 'pending-operation',
      managedOperationProfileId: 'managed-target',
      destinationProfileId: 'default',
    });
    services.notionService.createPage.mockResolvedValue({
      success: false,
      errorCode: 'NETWORK_ERROR',
    });
    const reply = vi.fn();

    await context.handlers.recoverLegacyManagedSave(
      {
        mode: 'create',
        acknowledgeDuplicateRisk: true,
        stableUrl: 'https://example.com',
        operationId: 'pending-operation',
        targetProfileId: 'managed-target',
        profileId: 'default',
      },
      validSender,
      reply
    );

    expect(reply).toHaveBeenCalledWith(
      expect.objectContaining({ success: false, errorCode: 'NETWORK_ERROR' })
    );
    expect(await service.getSavedPageData('https://example.com')).toMatchObject({
      managedOperationId: 'pending-operation',
      managedOperationProfileId: 'managed-target',
    });
  });

  test.each(['pending-local', null])(
    '舊頁屬於 A，未決目標是 B 或已無映射時，明選 B 也不能直接建立：%s',
    async pendingProfileId => {
      const service = usePageStorage();
      const services = context.mockServices;
      const pending = {
        notionPageId: 'previous-page',
        destinationProfileId: 'previous-local-profile',
        managedOperationId: 'pending-operation',
        managedOperationProfileId: 'managed-target',
      };
      await service.setSavedPageData('https://example.com', pending);
      services.destinationProfileResolver.resolveProfileForSave.mockResolvedValue(
        buildDestinationProfile({ id: 'pending-local' })
      );
      services.destinationProfileResolver.resolveLegacyTarget = vi
        .fn()
        .mockResolvedValue(pendingProfileId);
      services.notionService.createPage.mockResolvedValue(buildCreatePageResult());
      const reply = vi.fn();

      await context.handlers.savePage(
        { profileId: 'pending-local', explicitProfileSelection: true },
        validSender,
        reply
      );

      expect(reply).toHaveBeenCalledWith(
        expect.objectContaining({ errorCode: 'MANAGED_SAVE_UNKNOWN' })
      );
      expect(services.notionService.createPage).not.toHaveBeenCalled();
      expect(await service.getSavedPageData('https://example.com')).toMatchObject(pending);
    }
  );

  test.each(['https://example.com', 'https://example.com/original'])(
    '明選不同目的地仍可建立，保留未決目標與原儲存位置：%s',
    async originalUrl => {
      const service = usePageStorage();
      const services = context.mockServices;
      services.tabService.resolveTabUrl.mockResolvedValue({
        originalUrl,
        stableUrl: 'https://example.com',
        hasStableUrl: true,
        migrated: false,
      });
      services.destinationProfileResolver.resolveLegacyTarget = vi
        .fn()
        .mockResolvedValue('pending-local');
      services.destinationProfileResolver.resolveProfileForSave.mockResolvedValue(
        buildDestinationProfile({ id: 'different-local-profile' })
      );
      services.notionService.createPage.mockResolvedValue(
        buildCreatePageResult({
          pageId: 'different-destination-page',
          url: 'https://www.notion.so/different-destination-page',
        })
      );
      await service.setSavedPageData(originalUrl, {
        notionPageId: 'previous-page',
        destinationProfileId: 'previous-local-profile',
        managedOperationId: 'pending-operation',
        managedOperationProfileId: 'managed-target',
      });
      const reply = vi.fn();

      await context.handlers.savePage(
        { profileId: 'different-local-profile', explicitProfileSelection: true },
        validSender,
        reply
      );

      expect(reply).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
      expect(services.notionService.createPage).toHaveBeenCalledTimes(1);
      expect(await service.getSavedPageData(originalUrl)).toMatchObject({
        notionPageId: 'different-destination-page',
        destinationProfileId: 'different-local-profile',
        managedOperationId: 'pending-operation',
        managedOperationProfileId: 'managed-target',
      });
    }
  );

  test.each([false, true])(
    '另存目的地後記錄 alias，僅清理沒有未決操作的原網址記錄：pending=%s',
    async originalPending => {
      const service = usePageStorage();
      const stableUrl = 'https://example.com';
      const originalUrl = 'https://example.com/original';
      const pending = {
        managedOperationId: 'pending-operation',
        managedOperationProfileId: 'managed-target',
        destinationProfileId: 'pending-local',
      };
      await service.setSavedPageData(stableUrl, pending);
      await service.setSavedPageData(originalUrl, {
        notionPageId: 'stale-page',
        ...(originalPending ? pending : {}),
      });
      const alias = vi.spyOn(service, 'setUrlAlias');
      const remove = vi.spyOn(service, 'removeSavedPageData');
      const services = context.mockServices;
      services.tabService.resolveTabUrl.mockResolvedValue({
        stableUrl,
        originalUrl,
        hasStableUrl: true,
        migrated: false,
      });
      services.destinationProfileResolver.resolveProfileForSave.mockResolvedValue(
        buildDestinationProfile({ id: 'other' })
      );
      services.notionService.createPage.mockResolvedValue(
        buildCreatePageResult({ pageId: 'other-page' })
      );
      const reply = vi.fn();

      await context.handlers.savePage(
        { profileId: 'other', explicitProfileSelection: true },
        validSender,
        reply
      );

      expect(reply).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
      expect(alias).toHaveBeenCalledWith(originalUrl, stableUrl);
      expect(remove).toHaveBeenCalledTimes(originalPending ? 0 : 1);
      if (!originalPending) {
        expect(remove).toHaveBeenCalledWith(originalUrl);
      }
      expect(await service.getSavedPageData(stableUrl)).toMatchObject({
        notionPageId: 'other-page',
        destinationProfileId: 'other',
        managedOperationId: 'pending-operation',
        managedOperationProfileId: 'managed-target',
      });
    }
  );

  test('普通保存開始後，recovery 必須等待同一 URL 的 pending create 完成', async () => {
    const service = usePageStorage();
    const services = context.mockServices;
    await service.setSavedPageData('https://example.com', {
      notionPageId: 'previous-page',
      destinationProfileId: 'previous-local-profile',
      managedOperationId: 'pending-operation',
      managedOperationProfileId: 'managed-target',
    });
    services.destinationProfileResolver.resolveLegacyTarget = vi
      .fn()
      .mockResolvedValue('pending-local');
    services.destinationProfileResolver.resolveProfileForSave.mockImplementation(async profileId =>
      buildDestinationProfile({ id: profileId })
    );

    let resolveCreate;
    services.notionService.createPage.mockImplementation(
      () =>
        new Promise(resolve => {
          resolveCreate = resolve;
        })
    );

    const saveReply = vi.fn();
    const save = context.handlers.savePage(
      { profileId: 'different-local-profile', explicitProfileSelection: true },
      validSender,
      saveReply
    );
    await vi.waitFor(() => expect(services.notionService.createPage).toHaveBeenCalledTimes(1));

    const recoveryReply = vi.fn();
    const recovery = context.handlers.recoverLegacyManagedSave(
      {
        mode: 'bind',
        stableUrl: 'https://example.com',
        operationId: 'pending-operation',
        targetProfileId: 'managed-target',
        profileId: 'default',
        notionPageUrl: 'https://www.notion.so/recovered-page-0123456789abcdef0123456789abcdef',
      },
      validSender,
      recoveryReply
    );

    await Promise.resolve();
    await Promise.resolve();
    expect(recoveryReply).not.toHaveBeenCalled();

    resolveCreate({
      success: true,
      pageId: 'new-page',
      url: 'https://www.notion.so/new-page',
    });
    await Promise.all([save, recovery]);

    expect(saveReply).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
    expect(recoveryReply).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
    expect(await service.getSavedPageData('https://example.com')).toMatchObject({
      notionPageId: '0123456789abcdef0123456789abcdef',
      destinationProfileId: 'default',
    });
    expect(await service.getSavedPageData('https://example.com')).not.toHaveProperty(
      'managedOperationId'
    );
  });

  test('Managed operation 尚無 page ID 時不得回退成 direct create', async () => {
    const service = usePageStorage();
    await service.setSavedPageData('https://example.com', {
      managedOperationId: 'pending-managed-operation',
      managedOperationProfileId: 'retired-worker-profile',
      destinationProfileId: 'default',
    });
    context.mockServices.notionService.createPage.mockResolvedValueOnce(buildCreatePageResult());

    const sendResponse = vi.fn();
    await context.handlers.savePage({}, validSender, sendResponse);

    expect(context.mockServices.notionService.createPage).not.toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        errorCode: 'MANAGED_SAVE_UNKNOWN',
      })
    );
    expect(await service.getSavedPageData('https://example.com')).toMatchObject({
      managedOperationId: 'pending-managed-operation',
      notionPageId: null,
    });
  });

  test('舊未決操作的 direct create 失敗時保留 recovery marker 並回傳原始錯誤', async () => {
    const service = usePageStorage();
    const pending = {
      managedOperationId: 'pending-managed-operation',
      managedOperationProfileId: 'retired-worker-profile',
      destinationProfileId: 'other',
    };
    await service.setSavedPageData('https://example.com', pending);
    context.mockServices.destinationProfileResolver.resolveLegacyTarget = vi
      .fn()
      .mockResolvedValue('previous-target');
    context.mockServices.notionService.createPage.mockResolvedValue({
      success: false,
      errorCode: 'NETWORK_ERROR',
      error: 'network error',
    });
    const sendResponse = vi.fn();

    await context.handlers.savePage(
      { profileId: 'default', explicitProfileSelection: true },
      validSender,
      sendResponse
    );

    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({ success: false, errorCode: 'NETWORK_ERROR' })
    );
    expect(await service.getSavedPageData('https://example.com')).toMatchObject(pending);
  });

  test('舊未決操作 direct create 缺少 page ID 時回報 outcome unknown 並保留 marker', async () => {
    const service = usePageStorage();
    const pending = {
      managedOperationId: 'pending-managed-operation',
      managedOperationProfileId: 'retired-worker-profile',
      destinationProfileId: 'other',
    };
    await service.setSavedPageData('https://example.com', pending);
    context.mockServices.destinationProfileResolver.resolveLegacyTarget = vi
      .fn()
      .mockResolvedValue('previous-target');
    context.mockServices.notionService.createPage.mockResolvedValue({ success: true });
    const sendResponse = vi.fn();

    await context.handlers.savePage(
      { profileId: 'default', explicitProfileSelection: true },
      validSender,
      sendResponse
    );

    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({ success: false, errorCode: 'MANAGED_SAVE_UNKNOWN' })
    );
    expect(await service.getSavedPageData('https://example.com')).toMatchObject(pending);
  });

  test('舊未決 marker 在 create 前已被替換時不建立頁面', async () => {
    const service = usePageStorage();
    const pending = {
      managedOperationId: 'pending-managed-operation',
      managedOperationProfileId: 'retired-worker-profile',
      destinationProfileId: 'other',
    };
    await service.setSavedPageData('https://example.com', pending);
    await service.setSavedPageData('https://example.com', {
      ...pending,
      managedOperationId: 'newer-managed-operation',
    });
    vi.spyOn(service, 'getSavedPageData').mockResolvedValueOnce(pending);
    context.mockServices.destinationProfileResolver.resolveLegacyTarget = vi
      .fn()
      .mockResolvedValue('previous-target');
    const sendResponse = vi.fn();

    await context.handlers.savePage(
      { profileId: 'default', explicitProfileSelection: true },
      validSender,
      sendResponse
    );

    expect(context.mockServices.notionService.createPage).not.toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({ success: false, errorCode: 'MANAGED_SAVE_UNKNOWN' })
    );
    expect(await service.getSavedPageData('https://example.com')).toMatchObject({
      managedOperationId: 'newer-managed-operation',
      managedOperationProfileId: 'retired-worker-profile',
    });
  });

  test('刪除檢查遇到舊未決 marker 時不清理或重建頁面', async () => {
    const service = usePageStorage();
    const pending = {
      notionPageId: 'previous-page',
      destinationProfileId: 'default',
      managedOperationId: 'pending-managed-operation',
      managedOperationProfileId: 'retired-worker-profile',
    };
    await service.setSavedPageData('https://example.com', pending);
    context.mockServices.destinationProfileResolver.resolveLegacyTarget = vi
      .fn()
      .mockResolvedValue('other');
    context.mockServices.notionService.checkPageExists.mockResolvedValue(false);
    const sendResponse = vi.fn();

    await context.handlers.savePage(
      { profileId: 'default', explicitProfileSelection: true },
      validSender,
      sendResponse
    );

    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({ success: false, errorCode: 'MANAGED_SAVE_UNKNOWN' })
    );
    expect(context.mockServices.storageService.clearNotionStateWithRetry).not.toHaveBeenCalled();
    expect(context.mockServices.notionService.createPage).not.toHaveBeenCalled();
    expect(await service.getSavedPageData('https://example.com')).toMatchObject(pending);
  });

  test('recovery 拒絕非 extension sender', async () => {
    const error = { success: false, error: 'internal only' };
    validateInternalRequest.mockReturnValueOnce(error);
    const sendResponse = vi.fn();

    await context.handlers.recoverLegacyManagedSave(
      {},
      { id: 'untrusted-extension' },
      sendResponse
    );

    expect(sendResponse).toHaveBeenCalledExactlyOnceWith(error);
  });

  test('recovery 在受限 URL 不讀取或變更保存資料', async () => {
    chrome.tabs.query.mockResolvedValue([{ id: 1, url: 'chrome://settings' }]);
    isRestrictedInjectionUrl.mockReturnValue(true);
    const sendResponse = vi.fn();

    await context.handlers.recoverLegacyManagedSave({}, validSender, sendResponse);

    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({ success: false, error: expect.any(String) })
    );
    expect(context.mockServices.storageService.getSavedPageData).not.toHaveBeenCalled();
  });

  test('既有 page ID 與另一個未決 Managed target 並存時不得更新或新建', async () => {
    const service = usePageStorage();
    await service.setSavedPageData('https://example.com', {
      notionPageId: 'previous-destination-page',
      notionUrl: 'https://www.notion.so/previous-destination-page',
      managedOperationId: 'pending-managed-operation',
      managedOperationProfileId: 'retired-worker-profile',
      destinationProfileId: 'previous-local-destination',
    });

    const sendResponse = vi.fn();
    await context.handlers.savePage({}, validSender, sendResponse);

    expect(context.mockServices.notionService.checkPageExists).not.toHaveBeenCalled();
    expect(context.mockServices.notionService.refreshPageContent).not.toHaveBeenCalled();
    expect(context.mockServices.notionService.createPage).not.toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        errorCode: 'MANAGED_SAVE_UNKNOWN',
      })
    );
    expect(await service.getSavedPageData('https://example.com')).toMatchObject({
      notionPageId: 'previous-destination-page',
      managedOperationId: 'pending-managed-operation',
      managedOperationProfileId: 'retired-worker-profile',
      destinationProfileId: 'previous-local-destination',
    });
  });

  test('既有 page ID 與未決 operation 同一目的地時不得更新既有頁面', async () => {
    const service = usePageStorage();
    await service.setSavedPageData('https://example.com', {
      notionPageId: 'previous-destination-page',
      notionUrl: 'https://www.notion.so/previous-destination-page',
      managedOperationId: 'pending-managed-operation',
      managedOperationProfileId: 'retired-worker-profile',
      destinationProfileId: 'default',
    });
    context.mockServices.notionService.checkPageExists.mockResolvedValue(true);

    const sendResponse = vi.fn();
    await context.handlers.savePage({}, validSender, sendResponse);

    expect(context.mockServices.notionService.checkPageExists).not.toHaveBeenCalled();
    expect(context.mockServices.notionService.refreshPageContent).not.toHaveBeenCalled();
    expect(context.mockServices.notionService.updateHighlightsSection).not.toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        errorCode: 'MANAGED_SAVE_UNKNOWN',
      })
    );
    expect(await service.getSavedPageData('https://example.com')).toMatchObject({
      notionPageId: 'previous-destination-page',
      managedOperationId: 'pending-managed-operation',
      managedOperationProfileId: 'retired-worker-profile',
      destinationProfileId: 'default',
    });
  });

  test('舊目標直接使用本機 OAuth 建立頁面，不需要帳號或遠端預留操作', async () => {
    const services = context.mockServices;
    services.destinationProfileResolver.resolveProfileForSave.mockResolvedValue(
      buildDestinationProfile({
        id: 'second',
        managedDisconnected: true,
        managedProfileId: 'old-target',
      })
    );
    getActiveNotionToken.mockResolvedValue({ token: 'local-token', mode: 'oauth' });
    services.notionService.createPage.mockResolvedValue(buildCreatePageResult());
    const reply = vi.fn();
    await context.handlers.savePage({ profileId: 'second' }, validSender, reply);
    expect(services.notionService.createPage).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ apiKey: 'local-token' })
    );
    expect(reply).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, destinationProfileId: 'second' })
    );
  });

  const bindRequest = {
    mode: 'bind',
    profileId: 'default',
    stableUrl: 'https://example.com',
    operationId: 'pending-operation',
    targetProfileId: 'target',
    notionPageUrl: 'https://notion.so/Title-0123456789abcdef0123456789abcdef',
  };

  test.each([
    [{ stableUrl: 'https://example.org' }, 'LEGACY_MANAGED_SAVE_STALE'],
    [{ stableUrl: '' }, 'LEGACY_MANAGED_SAVE_STALE'],
    [{ operationId: null }, 'LEGACY_MANAGED_SAVE_STALE'],
    [{ operationId: ' ' }, 'LEGACY_MANAGED_SAVE_STALE'],
    [{ mode: 'retry' }, 'LEGACY_MANAGED_SAVE_STALE'],
    [{ targetProfileId: 'different' }, 'LEGACY_MANAGED_SAVE_STALE'],
    [{ profileId: '' }, 'LEGACY_MANAGED_SAVE_STALE'],
    [{ profileId: 123 }, 'LEGACY_MANAGED_SAVE_STALE'],
    [
      { notionPageUrl: 'https://example.org/0123456789abcdef0123456789abcdef' },
      'INVALID_NOTION_PAGE_URL',
    ],
    [{ notionPageUrl: 'https://www.notion.so/settings' }, 'INVALID_NOTION_PAGE_URL'],
    [
      { notionPageUrl: 'https://www.notion.so/10123456789abcdef0123456789abcdef' },
      'INVALID_NOTION_PAGE_URL',
    ],
    [
      { notionPageUrl: 'https://user@notion.so/0123456789abcdef0123456789abcdef' },
      'INVALID_NOTION_PAGE_URL',
    ],
    [{ mode: 'create' }, 'DUPLICATE_RISK_ACKNOWLEDGEMENT_REQUIRED'],
  ])('無效的復原請求 %j 不可改寫記錄', async (override, errorCode) => {
    const service = usePageStorage();
    const pending = {
      managedOperationId: bindRequest.operationId,
      managedOperationProfileId: 'target',
    };
    await service.setSavedPageData(bindRequest.stableUrl, pending);
    const reply = vi.fn();
    await context.handlers.recoverLegacyManagedSave(
      { ...bindRequest, ...override },
      validSender,
      reply
    );
    expect(reply).toHaveBeenCalledWith(expect.objectContaining({ success: false, errorCode }));
    expect(await service.getSavedPageData(bindRequest.stableUrl)).toMatchObject(pending);
    expect(context.mockServices.notionService.createPage).not.toHaveBeenCalled();
  });

  test.each(['missing-profile', 'profile-error', 'missing-target', 'missing-token', 'extraction'])(
    '復原建立在 %s 失敗時保留 marker，不建立頁面',
    async failure => {
      const service = usePageStorage();
      const services = context.mockServices;
      const pending = {
        managedOperationId: bindRequest.operationId,
        managedOperationProfileId: bindRequest.targetProfileId,
      };
      await service.setSavedPageData(bindRequest.stableUrl, pending);
      switch (failure) {
        case 'missing-profile': {
          services.destinationProfileResolver.resolveProfileForSave.mockResolvedValue(null);
          break;
        }
        case 'profile-error': {
          services.destinationProfileResolver.resolveProfileForSave.mockRejectedValue(
            new Error('profile unavailable')
          );
          break;
        }
        case 'missing-target': {
          services.destinationProfileResolver.resolveProfileForSave.mockResolvedValue(
            buildDestinationProfile({ notionDataSourceId: '' })
          );
          break;
        }
        case 'missing-token': {
          getActiveNotionToken.mockResolvedValue(null);
          break;
        }
        default: {
          services.pageContentService.extractContent.mockResolvedValue({
            extractionStatus: 'failed',
            blocks: [],
          });
        }
      }
      const reply = vi.fn();
      await context.handlers.recoverLegacyManagedSave(
        { ...bindRequest, mode: 'create', acknowledgeDuplicateRisk: true },
        validSender,
        reply
      );
      expect(reply).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ success: false }));
      expect(await service.getSavedPageData(bindRequest.stableUrl)).toMatchObject(pending);
      expect(services.notionService.createPage).not.toHaveBeenCalled();
    }
  );

  test('復原建立發生例外時保留 marker，不會自動重試', async () => {
    const service = usePageStorage();
    const pending = {
      managedOperationId: bindRequest.operationId,
      managedOperationProfileId: bindRequest.targetProfileId,
    };
    await service.setSavedPageData(bindRequest.stableUrl, pending);
    context.mockServices.notionService.createPage.mockRejectedValue(new Error('connection lost'));
    const reply = vi.fn();
    await context.handlers.recoverLegacyManagedSave(
      { ...bindRequest, mode: 'create', acknowledgeDuplicateRisk: true },
      validSender,
      reply
    );
    expect(reply).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        success: false,
        errorCode: 'LEGACY_MANAGED_SAVE_RECOVERY_FAILED',
      })
    );
    expect(await service.getSavedPageData(bindRequest.stableUrl)).toMatchObject(pending);
    expect(context.mockServices.notionService.createPage).toHaveBeenCalledTimes(1);
  });

  test('復原建立後部分區塊未寫入，保留新頁面 ID 並提示，不能再重播', async () => {
    const service = usePageStorage();
    await service.setSavedPageData(bindRequest.stableUrl, {
      managedOperationId: bindRequest.operationId,
      managedOperationProfileId: 'target',
    });
    context.mockServices.notionService.createPage.mockResolvedValue(
      buildCreatePageResult({ pageId: 'partial-page', appendResult: { success: false } })
    );
    const reply = vi.fn();
    await context.handlers.recoverLegacyManagedSave(
      { ...bindRequest, mode: 'create', acknowledgeDuplicateRisk: true },
      validSender,
      reply
    );
    expect(reply).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        notionPageId: 'partial-page',
        partial: true,
      })
    );
    const saved = await service.getSavedPageData(bindRequest.stableUrl);
    expect(saved.notionPageId).toBe('partial-page');
    expect(saved).not.toHaveProperty('managedOperationId');
  });

  test('舊操作已完成時不可透過復原操作覆寫原頁面', async () => {
    const service = usePageStorage();
    const completed = {
      managedOperationId: bindRequest.operationId,
      notionPageId: 'existing-page',
    };
    await service.setSavedPageData(bindRequest.stableUrl, completed);
    const reply = vi.fn();
    await context.handlers.recoverLegacyManagedSave(
      { ...bindRequest, targetProfileId: undefined },
      validSender,
      reply
    );
    expect(reply).toHaveBeenCalledWith(
      expect.objectContaining({ errorCode: 'LEGACY_MANAGED_SAVE_STALE' })
    );
    expect(await service.getSavedPageData(bindRequest.stableUrl)).toMatchObject(completed);
  });

  test.each(['timeout', 'missing ID', 'token error'])(
    '復原建立失敗時保留記錄：%s',
    async reason => {
      const service = usePageStorage();
      const pending = {
        managedOperationId: bindRequest.operationId,
        managedOperationProfileId: 'target',
      };
      await service.setSavedPageData(bindRequest.stableUrl, pending);
      const create = context.mockServices.notionService.createPage;
      if (reason === 'timeout') {
        create.mockRejectedValue(new Error('timeout'));
      } else if (reason === 'token error') {
        getActiveNotionToken.mockRejectedValueOnce(new Error('token unavailable'));
      } else {
        create.mockResolvedValue({ success: true });
      }
      const reply = vi.fn();
      await context.handlers.recoverLegacyManagedSave(
        { ...bindRequest, mode: 'create', acknowledgeDuplicateRisk: true },
        validSender,
        reply
      );
      expect(reply).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
      expect(await service.getSavedPageData(bindRequest.stableUrl)).toMatchObject(pending);
    }
  );

  test('首次解析 stable URL 時操作仍在 original URL，可補綁而不遺失原本的記錄', async () => {
    const service = usePageStorage();
    const originalUrl = 'https://example.com/original';
    context.mockServices.tabService.resolveTabUrl.mockResolvedValue({
      originalUrl,
      stableUrl: bindRequest.stableUrl,
      hasStableUrl: true,
      migrated: false,
    });
    await service.setSavedPageData(originalUrl, {
      managedOperationId: bindRequest.operationId,
      managedOperationProfileId: 'target',
    });
    const reply = vi.fn();
    await context.handlers.recoverLegacyManagedSave(bindRequest, validSender, reply);
    expect(reply).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
    expect(await service.getSavedPageData(originalUrl)).toMatchObject({
      notionUrl: bindRequest.notionPageUrl,
    });
    expect(await service.getSavedPageData(originalUrl)).not.toHaveProperty('managedOperationId');
  });

  function usePageStorage() {
    const { service, mockStorage } = createStorageServiceHarness(StorageService);
    const stored = {};
    mockStorageLookup(mockStorage, stored);
    mockStorage.local.set.mockImplementation(async patch => Object.assign(stored, patch));
    replaceSaveHandlers(context, { ...context.mockServices, storageService: service });
    return service;
  }

  test('無法讀取目標時不應假設它是 direct 目標', async () => {
    const services = context.mockServices;
    services.destinationProfileResolver.resolveProfileForSave.mockRejectedValue(
      new Error('storage unavailable')
    );
    const sendResponse = vi.fn();
    await context.handlers.savePage({}, validSender, sendResponse);
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({ errorCode: 'UNKNOWN_DESTINATION_PROFILE_ERROR' })
    );
    expect(getActiveNotionToken).not.toHaveBeenCalled();
    expect(services.pageContentService.extractContent).not.toHaveBeenCalled();
  });

  test('savePage: Notion page 建立成功但長文 append 局部失敗時仍保存 page identity', async () => {
    const sendResponse = vi.fn();
    context.mockServices.storageService.getSavedPageData.mockResolvedValue(null);
    context.mockServices.notionService.createPage.mockResolvedValue({
      success: true,
      pageId: 'created-page-id',
      url: 'https://notion.so/created-page-id',
      appendResult: {
        success: false,
        addedCount: 100,
        totalCount: 101,
        error: 'UNKNOWN_ERROR',
      },
    });

    await context.handlers.savePage({}, validSender, sendResponse);

    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, pageId: 'created-page-id' })
    );
    expect(context.mockServices.storageService.setSavedPageData).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        notionPageId: 'created-page-id',
        notionUrl: 'https://notion.so/created-page-id',
      })
    );
  });

  test('savePage: payload 帶 profileId 時應使用該 profile 的 Notion target', async () => {
    const sendResponse = vi.fn();
    context.mockServices.destinationProfileResolver.resolveProfileForSave.mockResolvedValue({
      id: 'profile-2',
      name: 'Research',
      notionDataSourceId: 'research-target',
      notionDataSourceType: 'page',
    });
    context.mockServices.storageService.getSavedPageData.mockResolvedValue(null);
    context.mockServices.notionService.createPage.mockResolvedValue({
      success: true,
      pageId: 'new-page-id',
      url: 'https://notion.so/new-page',
    });

    await context.handlers.savePage({ profileId: 'profile-2' }, validSender, sendResponse);

    expect(
      context.mockServices.destinationProfileResolver.resolveProfileForSave
    ).toHaveBeenCalledWith('profile-2');
    expect(context.mockServices.notionService.buildPageData).toHaveBeenCalledWith(
      expect.objectContaining({
        dataSourceId: 'research-target',
        dataSourceType: 'page',
      })
    );
    expect(context.mockServices.storageService.setSavedPageData).toHaveBeenCalledWith(
      'https://example.com',
      expect.objectContaining({ destinationProfileId: 'profile-2' })
    );
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        destinationProfileId: 'profile-2',
        destinationProfileName: 'Research',
      })
    );
  });

  test('savePage: profile 不存在時應回傳目的地錯誤且不提取內容', async () => {
    const sendResponse = vi.fn();
    context.mockServices.destinationProfileResolver.resolveProfileForSave.mockRejectedValue(
      new Error('Destination profile not found')
    );

    await context.handlers.savePage({ profileId: 'missing' }, validSender, sendResponse);

    expect(context.mockServices.pageContentService.extractContent).not.toHaveBeenCalled();
    expect(context.mockServices.notionService.createPage).not.toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.stringContaining('保存目的地'),
      })
    );
  });

  test('savePage: destinationProfileResolver 缺失時應回傳明確錯誤', async () => {
    const sendResponse = vi.fn();
    replaceSaveHandlers(context, {
      ...context.mockServices,
      destinationProfileResolver: null,
    });

    await context.handlers.savePage({}, validSender, sendResponse);

    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.any(String),
      })
    );
    expect(context.mockServices.pageContentService.extractContent).not.toHaveBeenCalled();
  });

  test.each([
    {
      title: '已保存頁改存到另一個 profile 時應建立新 Notion page',
      savedPageData: buildSavedPageState({
        notionPageId: 'existing-id',
        notionUrl: 'https://notion.so/existing-id',
        destinationProfileId: 'default',
      }),
      createPageResult: buildCreatePageResult({
        pageId: 'new-page-id',
        url: 'https://notion.so/new-page',
      }),
    },
    {
      title: 'legacy 已保存頁缺少 destinationProfileId 且改存 profile 時應建立新 Notion page',
      savedPageData: {
        notionPageId: 'existing-id',
        notionUrl: 'https://notion.so/existing-id',
      },
      createPageResult: {
        success: true,
        pageId: 'new-page-id',
        url: 'https://notion.so/new-page',
      },
    },
  ])('savePage: $title', async ({ savedPageData, createPageResult }) => {
    const sendResponse = vi.fn();
    context.mockServices.destinationProfileResolver.resolveProfileForSave.mockResolvedValue(
      buildDestinationProfile({
        id: 'profile-2',
        name: 'Research',
        notionDataSourceId: 'research-target',
        notionDataSourceType: 'page',
      })
    );
    context.mockServices.storageService.getSavedPageData.mockResolvedValue(savedPageData);
    context.mockServices.notionService.createPage.mockResolvedValue(createPageResult);

    await context.handlers.savePage({ profileId: 'profile-2' }, validSender, sendResponse);

    expect(context.mockServices.notionService.checkPageExists).not.toHaveBeenCalled();
    expect(context.mockServices.notionService.createPage).toHaveBeenCalled();
    expect(context.mockServices.storageService.setSavedPageData).toHaveBeenCalledWith(
      'https://example.com',
      expect.objectContaining({
        notionPageId: 'new-page-id',
        destinationProfileId: 'profile-2',
      })
    );
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, created: true, destinationProfileId: 'profile-2' })
    );
  });

  test('savePage: legacy 已保存頁缺少 destinationProfileId 且使用 default profile 時應更新既有頁面', async () => {
    const sendResponse = vi.fn();
    context.mockServices.storageService.getSavedPageData.mockResolvedValue({
      notionPageId: 'existing-id',
      notionUrl: 'https://notion.so/existing-id',
    });
    context.mockServices.notionService.checkPageExists.mockResolvedValue(true);
    context.mockServices.notionService.updateHighlightsSection.mockResolvedValue({
      success: true,
      pageId: 'existing-id',
    });
    context.mockServices.notionService.refreshPageContent.mockResolvedValue({
      success: true,
      pageId: 'existing-id',
    });

    await context.handlers.savePage({}, validSender, sendResponse);

    expect(context.mockServices.notionService.createPage).not.toHaveBeenCalled();
    expect(context.mockServices.notionService.checkPageExists).toHaveBeenCalledWith('existing-id', {
      apiKey: 'valid-key',
    });
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        updated: true,
        destinationProfileId: 'default',
      })
    );
  });

  test('savePage: legacy data source key 缺失時仍應使用 destination profile target 保存', async () => {
    const sendResponse = vi.fn();
    context.mockServices.storageService.getConfig.mockResolvedValue({
      notionApiKey: 'valid-key',
    });
    context.mockServices.destinationProfileResolver.resolveProfileForSave.mockResolvedValue({
      id: 'profile-2',
      name: 'Research',
      notionDataSourceId: 'research-target',
      notionDataSourceType: 'page',
    });
    context.mockServices.storageService.getSavedPageData.mockResolvedValue(null);
    context.mockServices.notionService.createPage.mockResolvedValue({
      success: true,
      pageId: 'new-page-id',
      url: 'https://notion.so/new-page',
    });

    await context.handlers.savePage({ profileId: 'profile-2' }, validSender, sendResponse);

    expect(
      context.mockServices.destinationProfileResolver.resolveProfileForSave
    ).toHaveBeenCalledWith('profile-2');
    expect(context.mockServices.pageContentService.extractContent).toHaveBeenCalled();
    expect(context.mockServices.notionService.buildPageData).toHaveBeenCalledWith(
      expect.objectContaining({
        dataSourceId: 'research-target',
        dataSourceType: 'page',
      })
    );
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, created: true, destinationProfileId: 'profile-2' })
    );
  });

  test('savePage: profile 解析失敗時不應暴露 raw error message', async () => {
    const sendResponse = vi.fn();
    context.mockServices.destinationProfileResolver.resolveProfileForSave.mockRejectedValue(
      new Error('internal worker stack: token exchange failed')
    );

    await context.handlers.savePage({ profileId: 'missing' }, validSender, sendResponse);

    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.any(String),
      })
    );
    const response = sendResponse.mock.calls.at(-1)[0];
    expect(response.error).toContain('保存目的地');
    expect(response.error).not.toContain('internal worker stack');
    expect(response.error).not.toContain('token exchange failed');
  });

  test('savePage: profile 解析失敗時 envelope 應帶 errorCode (ADR 0007)', async () => {
    const sendResponse = vi.fn();
    context.mockServices.destinationProfileResolver.resolveProfileForSave.mockRejectedValue(
      new Error('找不到目的地：xyz')
    );

    await context.handlers.savePage({ profileId: 'missing' }, validSender, sendResponse);

    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        errorCode: 'DESTINATION_PROFILE_NOT_FOUND',
      })
    );
  });

  test('savePage: profile resolver 拋出帶小寫 error.code 時應 normalize 為 SCREAMING_SNAKE_CASE', async () => {
    const sendResponse = vi.fn();
    const lowerCaseCodeError = Object.assign(new Error('downstream failure'), {
      code: 'destination_profile_not_allowed',
    });
    context.mockServices.destinationProfileResolver.resolveProfileForSave.mockRejectedValue(
      lowerCaseCodeError
    );

    await context.handlers.savePage({ profileId: 'gated' }, validSender, sendResponse);

    const response = sendResponse.mock.calls.at(-1)[0];
    expect(response.success).toBe(false);
    expect(response.errorCode).toBe('DESTINATION_PROFILE_NOT_ALLOWED');
    expect(response.error).toBe('此保存目的地目前不可使用，請改用其他保存目標。');
  });

  test('savePage: 下游 result 帶 errorCode 時 sendErrorResponse 應透傳並用 PATTERNS 直查 (ADR 0007)', async () => {
    const sendResponse = vi.fn();
    context.mockServices.storageService.getSavedPageData.mockResolvedValue(null);
    context.mockServices.notionService.createPage.mockResolvedValue({
      success: false,
      error: 'No tab with id: 1573595936',
      errorCode: 'NO_TAB_WITH_ID',
    });

    await context.handlers.savePage({}, validSender, sendResponse);

    const response = sendResponse.mock.calls.at(-1)[0];
    expect(response.success).toBe(false);
    expect(response.errorCode).toBe('NO_TAB_WITH_ID');
    expect(response.error).toBe(ERROR_MESSAGES.PATTERNS.NO_TAB_WITH_ID);
  });

  test('savePage: 下游 result 無 errorCode 時 envelope 不應出現 errorCode 鍵 (ADR 0007 向後相容)', async () => {
    const sendResponse = vi.fn();
    context.mockServices.storageService.getSavedPageData.mockResolvedValue(null);
    context.mockServices.notionService.createPage.mockResolvedValue({
      success: false,
      error: 'Network error',
    });

    await context.handlers.savePage({}, validSender, sendResponse);

    const response = sendResponse.mock.calls.at(-1)[0];
    expect(response.success).toBe(false);
    expect(response).not.toHaveProperty('errorCode');
  });

  test('savePage: 更新既有頁標註失敗時應回傳錯誤 envelope', async () => {
    const sendResponse = vi.fn();
    context.mockServices.storageService.getSavedPageData.mockResolvedValue({
      notionPageId: 'existing-id',
      destinationProfileId: 'default',
      title: 'Existing Title',
    });
    context.mockServices.injectionService.collectHighlights.mockResolvedValue([
      { text: 'highlight' },
    ]);
    context.mockServices.notionService.checkPageExists.mockResolvedValue(true);
    context.mockServices.notionService.updateHighlightsSection.mockResolvedValue({
      success: false,
      error: 'update failed',
      errorCode: 'NETWORK_ERROR',
    });

    await context.handlers.savePage({}, validSender, sendResponse);

    expect(context.mockServices.notionService.updateHighlightsSection).toHaveBeenCalledWith(
      'existing-id',
      expect.any(Array),
      { apiKey: 'valid-key' }
    );
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        errorCode: 'NETWORK_ERROR',
      })
    );
  });

  test('savePage: 刷新既有頁內容失敗時應回傳錯誤 envelope', async () => {
    const sendResponse = vi.fn();
    context.mockServices.storageService.getSavedPageData.mockResolvedValue({
      notionPageId: 'existing-id',
      destinationProfileId: 'default',
      title: 'Existing Title',
    });
    context.mockServices.injectionService.collectHighlights.mockResolvedValue([]);
    context.mockServices.notionService.checkPageExists.mockResolvedValue(true);
    context.mockServices.notionService.refreshPageContent.mockResolvedValue({
      success: false,
      error: 'refresh failed',
      errorCode: 'NETWORK_ERROR',
    });

    await context.handlers.savePage({}, validSender, sendResponse);

    expect(context.mockServices.notionService.refreshPageContent).toHaveBeenCalledWith(
      'existing-id',
      expect.any(Array),
      expect.objectContaining({ apiKey: 'valid-key' })
    );
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        errorCode: 'NETWORK_ERROR',
      })
    );
  });

  test('savePage: 提取結果為 failed 時不應建立 Notion 頁面', async () => {
    const sendResponse = vi.fn();
    context.mockServices.storageService.getSavedPageData.mockResolvedValue(null);
    context.mockServices.pageContentService.extractContent.mockResolvedValue({
      extractionStatus: 'failed',
      title: 'Protected Page',
      blocks: [
        {
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [
              {
                type: 'text',
                text: { content: 'Extraction failed. The page may be empty or protected.' },
              },
            ],
          },
        },
      ],
      error: 'Content extraction failed',
    });

    await context.handlers.savePage({}, validSender, sendResponse);

    expect(context.mockServices.notionService.createPage).not.toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.any(String),
      })
    );
  });

  test.each([
    { inputType: 'data_source', expectedType: 'database' },
    { inputType: 'invalid_type', expectedType: 'database' },
  ])(
    'savePage: notionDataSourceType=$inputType 應正規化/回退為 $expectedType 並傳遞給 buildPageData',
    async ({ inputType, expectedType }) => {
      const sendResponse = vi.fn();
      context.mockServices.storageService.getConfig.mockResolvedValue({
        notionApiKey: 'valid-key',
        notionDataSourceId: 'ds-123',
        notionDataSourceType: inputType,
      });
      context.mockServices.storageService.getSavedPageData.mockResolvedValue(null);
      context.mockServices.notionService.createPage.mockResolvedValue({
        success: true,
        pageId: 'new-page-id',
        url: 'https://notion.so/new-page',
      });

      await context.handlers.savePage({}, validSender, sendResponse);

      expect(context.mockServices.notionService.buildPageData).toHaveBeenCalledWith(
        expect.objectContaining({ dataSourceType: expectedType })
      );
      expect(sendResponse).toHaveBeenCalledWith(
        expect.objectContaining({ success: true, created: true })
      );
    }
  );

  test('savePage: 當 stableUrl 與 originalUrl 不同時應設定 alias', async () => {
    const sendResponse = vi.fn();
    const stableUrl = 'https://example.com/stable';
    const originalUrl = 'https://example.com/original';

    context.mockServices.storageService.getSavedPageData.mockResolvedValue(null);
    context.mockServices.notionService.createPage.mockResolvedValue({
      success: true,
      pageId: 'new-page-id',
      url: 'https://notion.so/new-page',
    });

    // 模擬 resolveTabUrl 返回不一致的 URL
    context.mockServices.tabService.resolveTabUrl.mockResolvedValue({
      stableUrl,
      originalUrl,
      migrated: false,
    });

    await context.handlers.savePage({}, validSender, sendResponse);

    expect(context.mockServices.storageService.setUrlAlias).toHaveBeenCalledWith(
      originalUrl,
      stableUrl
    );
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({ success: true, created: true })
    );
  });

  test.each([
    {
      title: '已有頁面且有新標註，應更新標註',
      highlights: [{ text: 'highlight' }],
      serviceMethod: 'updateHighlightsSection',
      serviceResult: { success: true },
      expectedResponse: { highlightsUpdated: true },
    },
    {
      title: '已有頁面且無新標註，應刷新內容',
      highlights: [],
      serviceMethod: 'refreshPageContent',
      serviceResult: { success: true },
      expectedResponse: { updated: true },
    },
  ])('savePage: $title', async ({ highlights, serviceMethod, serviceResult, expectedResponse }) => {
    const sendResponse = vi.fn();
    context.mockServices.storageService.getSavedPageData.mockResolvedValue({
      notionPageId: 'existing-id',
      destinationProfileId: 'default',
    });
    context.mockServices.notionService.checkPageExists.mockResolvedValue(true);
    context.mockServices.injectionService.collectHighlights.mockResolvedValue(highlights);
    context.mockServices.notionService[serviceMethod].mockResolvedValue(serviceResult);

    await context.handlers.savePage({}, validSender, sendResponse);

    expect(context.mockServices.notionService[serviceMethod]).toHaveBeenCalled();
    expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining(expectedResponse));
  });

  test('savePage: pageExists 連續兩次 false 才應清理並重建', async () => {
    const sendResponse = vi.fn();
    context.mockServices.storageService.getSavedPageData.mockResolvedValue({
      notionPageId: 'existing-id',
      notionUrl: 'https://notion.so/existing-id',
      destinationProfileId: 'default',
    });
    context.mockServices.notionService.checkPageExists.mockResolvedValue(false);
    context.mockServices.notionService.createPage.mockResolvedValue({
      success: true,
      pageId: 'new-page-id',
      url: 'https://notion.so/new-page-id',
    });

    await context.handlers.savePage({}, validSender, sendResponse);
    expect(context.mockServices.storageService.clearNotionStateWithRetry).not.toHaveBeenCalled();
    expect(sendResponse).toHaveBeenLastCalledWith(
      expect.objectContaining({ success: false, deletionPending: true })
    );

    await context.handlers.savePage({}, validSender, sendResponse);
    expect(context.mockServices.storageService.clearNotionStateWithRetry).toHaveBeenCalledWith(
      'https://example.com',
      expect.objectContaining({
        source: 'saveHandlers._handlePageRecreation',
        expectedPageId: 'existing-id',
      })
    );
    expect(context.mockServices.notionService.createPage).toHaveBeenCalled();
  });

  describe('savePage cleanup failure handling', () => {
    const setupCleanupFailureRecreateFlow = () => {
      context.mockServices.storageService.getSavedPageData.mockResolvedValue({
        notionPageId: 'existing-id',
        notionUrl: 'https://notion.so/existing-id',
        destinationProfileId: 'default',
      });
      context.mockServices.notionService.checkPageExists.mockResolvedValue(false);
      context.mockServices.storageService.clearNotionStateWithRetry.mockResolvedValue({
        cleared: false,
        attempts: 2,
        error: new Error('storage failure'),
      });
    };

    test.each([
      {
        title: 'cleanup failure 不應外露，create 成功時仍應回傳重建成功',
        createPageResult: {
          success: true,
          pageId: 'new-page-id',
          url: 'https://notion.so/new-page-id',
        },
        expectedLastResponse: {
          success: true,
          recreated: true,
        },
        unexpectedLastResponse: {
          success: false,
          error: '清除本地 Notion 狀態失敗',
        },
      },
      {
        title: 'cleanup failure 不應覆蓋真正的 createPage 錯誤',
        createPageResult: {
          success: false,
          error: 'create_failed',
        },
        expectedLastResponse: {
          success: false,
          error: ERROR_MESSAGES.DEFAULT,
        },
        unexpectedLastResponse: {
          error: '清除本地 Notion 狀態失敗',
        },
      },
    ])('$title', async ({ createPageResult, expectedLastResponse, unexpectedLastResponse }) => {
      const sendResponse = vi.fn();
      setupCleanupFailureRecreateFlow();
      context.mockServices.notionService.createPage.mockResolvedValue(createPageResult);

      await context.handlers.savePage({}, validSender, sendResponse);
      await context.handlers.savePage({}, validSender, sendResponse);

      expect(sendResponse).toHaveBeenLastCalledWith(expect.objectContaining(expectedLastResponse));
      expect(sendResponse).not.toHaveBeenLastCalledWith(
        expect.objectContaining(unexpectedLastResponse)
      );
      expect(context.mockServices.tabService.confirmRemotePageMissing).toHaveBeenCalledWith(
        'existing-id'
      );
      expect(context.mockServices.tabService.confirmRemotePageMissing).toHaveBeenCalledTimes(3);
      expect(Logger.error).toHaveBeenCalledWith(
        '重建頁面前清除本地 Notion 狀態失敗，改以內部自癒處理',
        expect.objectContaining({
          action: 'recreatePage',
          operation: 'clearNotionStateWithCanonicalPath',
          hasNormalizedUrl: true,
          attempts: 2,
          error: expect.any(Object),
        })
      );
    });

    test('cleanup skipped 時不應繼續重建新頁面', async () => {
      const sendResponse = vi.fn();
      context.mockServices.storageService.getSavedPageData.mockResolvedValue({
        notionPageId: 'existing-id',
        notionUrl: 'https://notion.so/existing-id',
        destinationProfileId: 'default',
      });
      context.mockServices.notionService.checkPageExists.mockResolvedValue(false);
      context.mockServices.storageService.clearNotionStateWithRetry.mockResolvedValue({
        cleared: false,
        skipped: true,
        reason: 'pageId_mismatch',
        attempts: 1,
        recovered: false,
      });

      await context.handlers.savePage({}, validSender, sendResponse);
      await context.handlers.savePage({}, validSender, sendResponse);

      expect(context.mockServices.storageService.clearNotionStateWithRetry).toHaveBeenCalledWith(
        'https://example.com',
        expect.objectContaining({
          source: 'saveHandlers._handlePageRecreation',
          expectedPageId: 'existing-id',
        })
      );
      expect(context.mockServices.notionService.createPage).not.toHaveBeenCalled();
      expect(sendResponse).toHaveBeenLastCalledWith(
        expect.objectContaining({
          success: false,
          error: ERROR_MESSAGES.USER_MESSAGES.CHECK_PAGE_EXISTENCE_FAILED,
        })
      );
    });

    test('page existence unknown 時不清理本地狀態', async () => {
      const sendResponse = vi.fn();
      context.mockServices.storageService.getSavedPageData.mockResolvedValue({
        notionPageId: 'existing-id',
        notionUrl: 'https://notion.so/existing-id',
        destinationProfileId: 'default',
      });
      context.mockServices.notionService.checkPageExists.mockResolvedValue(null);

      await context.handlers.savePage({}, validSender, sendResponse);

      expect(context.mockServices.storageService.clearNotionStateWithRetry).not.toHaveBeenCalled();
      expect(context.mockServices.notionService.createPage).not.toHaveBeenCalled();
      expect(sendResponse).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: ERROR_MESSAGES.USER_MESSAGES.CHECK_PAGE_EXISTENCE_FAILED,
        })
      );
    });
  });

  // ===== openNotionPage Tests =====

  describe('Coverage Improvements', () => {
    const activeTabSender = () => ({ id: chrome.runtime.id });

    const savePageWithActiveTab = async ({ sender = activeTabSender(), tabUrl } = {}) => {
      const sendResponse = vi.fn();

      if (tabUrl) {
        chrome.tabs.query.mockResolvedValue([{ id: 1, url: tabUrl }]);
      }

      await context.handlers.savePage({}, sender, sendResponse);

      return sendResponse;
    };

    beforeEach(() => {
      isRestrictedInjectionUrl.mockReturnValue(false);
      validateInternalRequest.mockReturnValue(null);
      context.mockServices.storageService.getConfig.mockResolvedValue({
        notionApiKey: 'valid-key',
        notionDataSourceId: 'db-123',
      });
      // Mock other services to prevent undefined errors in flows that reach them
      context.mockServices.injectionService.collectHighlights.mockResolvedValue([]);
      context.mockServices.injectionService.injectHighlighter.mockResolvedValue(true);
      context.mockServices.pageContentService.extractContent.mockResolvedValue({
        extractionStatus: 'success',
        title: 'Test Page',
        blocks: [],
      });
    });

    test('savePage: 應拒絕非法內部請求', async () => {
      validateInternalRequest.mockReturnValue({ error: 'Access denied' });
      const sendResponse = await savePageWithActiveTab({ sender: { id: 'wrong-id' } });

      expect(validateInternalRequest).toHaveBeenCalled();
      expect(sendResponse).toHaveBeenCalledWith(
        expect.objectContaining({ error: 'Access denied' })
      );
    });

    test('savePage: 應拒絕受限 URL', async () => {
      isRestrictedInjectionUrl.mockReturnValue(true);
      const sendResponse = await savePageWithActiveTab({ tabUrl: 'chrome://settings' });

      expect(isRestrictedInjectionUrl).toHaveBeenCalledWith('chrome://settings');
      expect(sendResponse).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.stringMatching(/不支[持援]|restricted/i),
        })
      );
    });

    test('savePage: API Key 缺失應報錯', async () => {
      context.mockServices.storageService.getConfig.mockResolvedValue({});
      getActiveNotionToken.mockResolvedValueOnce({ token: null, mode: null });
      const sendResponse = await savePageWithActiveTab({ tabUrl: 'https://example.com' });

      expect(sendResponse).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: ERROR_MESSAGES.PATTERNS.API_KEY_NOT_CONFIGURED,
        })
      );
    });

    test('savePage: data source 缺失且無 destination fallback 時應在 legacy config 驗證階段報錯', async () => {
      const sendResponse = vi.fn();
      context.mockServices.storageService.getConfig.mockResolvedValue({
        notionApiKey: 'valid-key',
      });
      context.mockServices.destinationProfileResolver.resolveProfileForSave.mockRejectedValue(
        new Error('找不到目的地：default')
      );

      await context.handlers.savePage({}, validSender, sendResponse);

      expect(context.mockServices.pageContentService.extractContent).not.toHaveBeenCalled();
      expect(sendResponse).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          errorCode: 'DESTINATION_PROFILE_NOT_FOUND',
        })
      );
    });

    test('savePage: 內容提取失敗應報錯', async () => {
      context.mockServices.pageContentService.extractContent.mockRejectedValue(
        new Error('Extract failed')
      );
      const sendResponse = await savePageWithActiveTab({ tabUrl: 'https://example.com' });

      expect(Logger.error).toHaveBeenCalledWith(
        expect.stringMatching(/內容提取失敗|驗證失敗/),
        expect.anything()
      );
      expect(sendResponse).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.stringMatching(/內容提取失敗|驗證失敗|Missing/),
        })
      );
    });

    test('savePage: 應處理創建頁面失敗', async () => {
      context.mockServices.storageService.getSavedPageData.mockResolvedValue(null);
      context.mockServices.notionService.createPage.mockResolvedValue({
        success: false,
        error: 'Create failed',
      });
      const sendResponse = await savePageWithActiveTab({ tabUrl: 'https://example.com' });

      expect(sendResponse).toHaveBeenCalledWith(
        expect.objectContaining({ success: false }) // Relax expectation
      );
    });

    test('SAVE_PAGE_FROM_RAIL: 非 content script 請求應被拒絕且不讀設定', async () => {
      const sendResponse = vi.fn();

      await context.handlers.SAVE_PAGE_FROM_RAIL({}, { id: 'mock-extension-id' }, sendResponse);

      expect(context.mockServices.storageService.getConfig).not.toHaveBeenCalled();
      expect(sendResponse).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.any(String),
        })
      );
    });

    test('SAVE_PAGE_FROM_RAIL: 受限 URL 應被拒絕且不提取內容', async () => {
      const sendResponse = vi.fn();
      isRestrictedInjectionUrl.mockReturnValue(true);

      await context.handlers.SAVE_PAGE_FROM_RAIL(
        {},
        { id: 'mock-extension-id', tab: { id: 2, url: 'chrome://settings' } },
        sendResponse
      );

      expect(context.mockServices.pageContentService.extractContent).not.toHaveBeenCalled();
      expect(sendResponse).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.any(String),
        })
      );
    });

    test('SAVE_PAGE_FROM_RAIL: token 缺失時應在 config 驗證階段報錯', async () => {
      const sendResponse = vi.fn();
      getActiveNotionToken.mockResolvedValueOnce({ token: null, mode: null });

      await context.handlers.SAVE_PAGE_FROM_RAIL(
        {},
        { id: 'mock-extension-id', tab: { id: 2, url: 'https://example.com' } },
        sendResponse
      );

      expect(context.mockServices.pageContentService.extractContent).not.toHaveBeenCalled();
      expect(sendResponse).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: ERROR_MESSAGES.PATTERNS.API_KEY_NOT_CONFIGURED,
        })
      );
    });

    test('SAVE_PAGE_FROM_RAIL: 保存流程非預期錯誤時應由 content-script save catch 回傳錯誤', async () => {
      const sendResponse = vi.fn();
      context.mockServices.tabService.resolveTabUrl.mockRejectedValue(new Error('resolve failed'));

      await context.handlers.SAVE_PAGE_FROM_RAIL(
        {},
        { id: 'mock-extension-id', tab: { id: 2, url: 'https://example.com' } },
        sendResponse
      );

      expect(Logger.error).toHaveBeenCalledWith(
        '從 Floating Rail 保存頁面時發生錯誤',
        expect.objectContaining({
          action: 'SAVE_PAGE_FROM_RAIL',
          result: 'failed',
          error: 'resolve failed',
        })
      );
      expect(sendResponse).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.any(String),
        })
      );
    });
  });

  describe('toast 推送（save failure → SHOW_TOAST）', () => {
    const toolbarSender = { id: 'mock-extension-id', tab: { id: 5, url: 'https://example.com' } };

    const mockCreatePageFailure = ({ errorCode, errorText }) => {
      context.mockServices.notionService.createPage.mockResolvedValue({
        success: false,
        error: errorText,
        errorCode,
      });
    };

    const saveFromToolbarAction = async (action = 'SAVE_PAGE_FROM_TOOLBAR') => {
      const sendResponse = vi.fn();

      await context.handlers[action]({}, toolbarSender, sendResponse);

      return sendResponse;
    };

    beforeEach(() => {
      context.mockServices.storageService.getConfig.mockResolvedValue({ notionApiKey: 'key' });
      context.mockServices.storageService.getSavedPageData.mockResolvedValue(null);
      context.mockServices.injectionService.collectHighlights.mockResolvedValue([]);
      context.mockServices.notionService.buildPageData.mockReturnValue({ pageData: {} });
      context.mockServices.pageContentService.extractContent.mockResolvedValue({
        extractionStatus: 'success',
        title: 'Test',
        blocks: [],
      });
    });

    test.each([
      [
        'SAVE_PAGE_FROM_TOOLBAR',
        'auth 失敗（UNAUTHORIZED）→ 推送 SYNC_FAILED_AUTH toast (Toolbar)',
      ],
      ['SAVE_PAGE_FROM_RAIL', 'auth 失敗（UNAUTHORIZED）→ 推送 SYNC_FAILED_AUTH toast (Rail)'],
    ])('%s', async (action, _title) => {
      mockCreatePageFailure({ errorCode: 'UNAUTHORIZED', errorText: 'unauthorized' });

      await saveFromToolbarAction(action);

      expect(chrome.tabs.sendMessage).toHaveBeenCalledWith(
        5,
        expect.objectContaining({
          action: 'SHOW_TOAST',
          messageKey: 'SYNC_FAILED_AUTH',
          level: 'error',
        })
      );
    });

    test.each([
      {
        errorCode: 'RATE_LIMITED',
        errorText: 'rate limited',
        messageKey: 'SYNC_FAILED_RATE_LIMIT',
      },
      {
        errorCode: 'NETWORK_ERROR',
        errorText: 'network error',
        messageKey: 'SYNC_FAILED_NETWORK',
      },
      {
        errorCode: 'OBJECT_NOT_FOUND',
        errorText: 'not found',
        messageKey: 'SYNC_FAILED_PAGE',
      },
    ])('$errorCode 失敗 → 推送 $messageKey toast', async ({ errorCode, errorText, messageKey }) => {
      mockCreatePageFailure({ errorCode, errorText });

      await saveFromToolbarAction();

      expect(chrome.tabs.sendMessage).toHaveBeenCalledWith(
        5,
        expect.objectContaining({
          action: 'SHOW_TOAST',
          messageKey,
          level: 'error',
        })
      );
    });

    test('不在映射表的 errorCode → 不推送 toast', async () => {
      mockCreatePageFailure({
        errorCode: 'SOME_UNKNOWN_CODE',
        errorText: 'some unknown error',
      });

      await saveFromToolbarAction();

      expect(chrome.tabs.sendMessage).not.toHaveBeenCalledWith(
        5,
        expect.objectContaining({ action: 'SHOW_TOAST' })
      );
    });
  });

  describe('error 物件為 null/undefined 時的日誌容錯', () => {
    const validSender = {
      id: 'mock-extension-id',
      origin: 'chrome-extension://mock-extension-id',
    };

    beforeEach(() => {
      isRestrictedInjectionUrl.mockReturnValue(false);
      validateInternalRequest.mockReturnValue(null);
      chrome.tabs.query.mockResolvedValue([{ id: 1, url: 'https://example.com' }]);
      context.mockServices.storageService.getConfig.mockResolvedValue({
        notionApiKey: 'valid-key',
        notionDataSourceId: 'db-123',
      });
      context.mockServices.injectionService.injectHighlighter.mockResolvedValue(true);
      context.mockServices.injectionService.collectHighlights.mockResolvedValue([]);
      context.mockServices.notionService.buildPageData.mockReturnValue({
        pageData: {},
        validBlocks: [],
      });
      context.mockServices.pageContentService.extractContent.mockResolvedValue({
        extractionStatus: 'success',
        title: 'Test Page',
        blocks: [],
      });
    });

    test('extractContentSafely: extractContent 以 undefined reject 時不應拋 TypeError，仍應記錄提取異常並交回提取失敗', async () => {
      const sendResponse = vi.fn();
      context.mockServices.storageService.getSavedPageData.mockResolvedValue(null);
      // 以 undefined 拒絕，重現非標準 error 物件
      context.mockServices.pageContentService.extractContent.mockRejectedValue(undefined);

      await context.handlers.savePage({}, validSender, sendResponse);

      // 提取異常應在 extractContentSafely 內被吞掉並記錄，而非二次崩潰
      expect(Logger.error).toHaveBeenCalledWith(
        '內容提取發生異常',
        expect.objectContaining({ action: 'extractContent' })
      );
      // 不應冒泡到外層「未預期錯誤」catch
      expect(Logger.error).not.toHaveBeenCalledWith('保存頁面時發生未預期錯誤', expect.anything());
    });

    test('recordUrlAlias: setUrlAlias 以 undefined reject 時不應讓已成功的保存被回報為失敗', async () => {
      const sendResponse = vi.fn();
      const stableUrl = 'https://example.com/stable';
      const originalUrl = 'https://example.com/original';

      context.mockServices.storageService.getSavedPageData.mockResolvedValue(null);
      context.mockServices.notionService.createPage.mockResolvedValue({
        success: true,
        pageId: 'new-page-id',
        url: 'https://notion.so/new-page',
      });
      context.mockServices.tabService.resolveTabUrl.mockResolvedValue({
        stableUrl,
        originalUrl,
        migrated: false,
        hasStableUrl: false,
      });
      context.mockServices.storageService.setUrlAlias.mockRejectedValue(undefined);

      await context.handlers.savePage({}, validSender, sendResponse);

      expect(sendResponse).toHaveBeenCalledWith(
        expect.objectContaining({ success: true, created: true })
      );
      expect(Logger.warn).toHaveBeenCalledWith(
        '設定 URL alias 失敗（不影響主流程）',
        expect.objectContaining({ action: 'setUrlAlias' })
      );
    });

    test('removeStaleOriginalSavedData: removeSavedPageData 以 undefined reject 時不應讓已成功的保存被回報為失敗', async () => {
      const sendResponse = vi.fn();
      const stableUrl = 'https://example.com/stable';
      const originalUrl = 'https://example.com/original';

      context.mockServices.tabService.resolveTabUrl.mockResolvedValue({
        stableUrl,
        originalUrl,
        migrated: false,
        hasStableUrl: false,
      });
      // normUrl(stableUrl) 為新頁；originalUrl 存在 pageId 不同的舊資料，觸發清除
      context.mockServices.storageService.getSavedPageData.mockImplementation(url => {
        if (url === originalUrl) {
          return Promise.resolve({ notionPageId: 'stale-id' });
        }
        return Promise.resolve(null);
      });
      context.mockServices.notionService.createPage.mockResolvedValue({
        success: true,
        pageId: 'new-page-id',
        url: 'https://notion.so/new-page',
      });
      context.mockServices.storageService.removeSavedPageData = vi
        .fn()
        .mockRejectedValue(undefined);

      await context.handlers.savePage({}, validSender, sendResponse);

      expect(sendResponse).toHaveBeenCalledWith(
        expect.objectContaining({ success: true, created: true })
      );
      expect(Logger.warn).toHaveBeenCalledWith(
        '清除 originalUrl 舊 savedData 失敗（不影響主流程）',
        expect.objectContaining({ action: 'cleanStaleOriginalUrl' })
      );
    });
  });
});
