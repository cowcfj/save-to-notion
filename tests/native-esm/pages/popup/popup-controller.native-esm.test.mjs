/**
 * Popup Controller 測試
 *
 * 測試 popup/popup.js 的初始化和事件協調邏輯
 */

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { UI_MESSAGES, ERROR_MESSAGES } from '../../../../scripts/config/shared/messages.js';

const mockPopupUiModule = {
  getElements: vi.fn(),
  initializePopupStaticText: vi.fn(),
  setAccountSectionVisible: vi.fn(),
  updateUIForLoggedOutAccount: vi.fn(),
  updateUIForLoggedInAccount: vi.fn(),
  updateUIForSavedPage: vi.fn(),
  updateUIForUnsavedPage: vi.fn(),
  showLegacySaveRecovery: vi.fn(),
  renderDestinationSelector: vi.fn(),
  setAccountStatusError: vi.fn(),
  setStatus: vi.fn(),
  setButtonState: vi.fn(),
  formatSaveSuccessMessage: vi.fn(),
};

const mockPopupActionsModule = {
  checkSettings: vi.fn(),
  checkPageStatus: vi.fn(),
  savePage: vi.fn(),
  recoverLegacyManagedSave: vi.fn(),
  getDestinationState: vi.fn(),
  startHighlight: vi.fn(),
  openNotionPage: vi.fn(),
  getActiveTab: vi.fn(),
  getPopupAccountState: vi.fn(),
  startAccountLogin: vi.fn(),
  openAccountManagement: vi.fn(),
  setPopupTempProfile: vi.fn().mockResolvedValue(),
};

const mockLogger = {
  debug: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  ready: vi.fn(),
  start: vi.fn(),
  success: vi.fn(),
  warn: vi.fn(),
};

const mockLoggerModule = {
  __esModule: true,
  default: mockLogger,
  ...mockLogger,
};

const mockEnvModule = {
  BUILD_ENV: {
    ENABLE_ACCOUNT: true,
  },
};

await vi.doMock('../../../../pages/popup/popupUI.js', () => mockPopupUiModule);
await vi.doMock('../../../../pages/popup/popupActions.js', () => mockPopupActionsModule);
await vi.doMock('../../../../scripts/utils/Logger.js', () => mockLoggerModule);
await vi.doMock('../../../../scripts/config/env/index.js', () => mockEnvModule);

let initPopup;
let getElements;
let initializePopupStaticText;
let setAccountSectionVisible;
let updateUIForLoggedOutAccount;
let updateUIForLoggedInAccount;
let updateUIForSavedPage;
let updateUIForUnsavedPage;
let renderDestinationSelector;
let setAccountStatusError;
let setStatus;
let setButtonState;
let formatSaveSuccessMessage;
let checkSettings;
let checkPageStatus;
let savePage;
let getDestinationState;
let startHighlight;
let openNotionPage;
let getActiveTab;
let getPopupAccountState;
let startAccountLogin;
let openAccountManagement;
let setPopupTempProfile;
let Logger;
let BUILD_ENV;

beforeAll(async () => {
  ({ initPopup } = await import('../../../../pages/popup/popup.js'));
  ({
    getElements,
    initializePopupStaticText,
    setAccountSectionVisible,
    updateUIForLoggedOutAccount,
    updateUIForLoggedInAccount,
    updateUIForSavedPage,
    updateUIForUnsavedPage,
    renderDestinationSelector,
    setAccountStatusError,
    setStatus,
    setButtonState,
    formatSaveSuccessMessage,
  } = await import('../../../../pages/popup/popupUI.js'));
  ({
    checkSettings,
    checkPageStatus,
    savePage,
    getDestinationState,
    startHighlight,
    openNotionPage,
    getActiveTab,
    getPopupAccountState,
    startAccountLogin,
    openAccountManagement,
    setPopupTempProfile,
  } = await import('../../../../pages/popup/popupActions.js'));
  ({ default: Logger } = await import('../../../../scripts/utils/Logger.js'));
  ({ BUILD_ENV } = await import('../../../../scripts/config/env/index.js'));
});

beforeEach(() => {
  initializePopupStaticText.mockReset();
  setAccountSectionVisible.mockReset();
  updateUIForLoggedOutAccount.mockReset();
  updateUIForLoggedInAccount.mockReset();
  setAccountStatusError.mockReset();
  getPopupAccountState.mockReset();
  startAccountLogin.mockReset();
  openAccountManagement.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

// Helper to trigger event
async function triggerEvent(element, eventType = 'click') {
  const handler = element.addEventListener.mock.calls.find(call => call[0] === eventType)[1];
  await handler({ target: element });
}

function createDeferred() {
  let resolveDeferred;
  let rejectDeferred;
  const promise = new Promise((resolve, reject) => {
    resolveDeferred = resolve;
    rejectDeferred = reject;
  });
  return { promise, resolve: resolveDeferred, reject: rejectDeferred };
}

async function flushAsyncHandlers() {
  await Promise.resolve();
  await Promise.resolve();
}

function createPopupButton(overrides = {}) {
  return { addEventListener: vi.fn(), style: {}, dataset: {}, disabled: false, ...overrides };
}

function createPopupMockElements() {
  return {
    saveButton: createPopupButton(),
    highlightButton: createPopupButton(),
    manageButton: createPopupButton(),
    openNotionButton: createPopupButton({
      getAttribute: vi.fn(),
      dataset: { url: 'https://notion.so/new' },
    }),
    accountSection: { style: { display: 'none' } },
    accountButton: createPopupButton({
      querySelector: vi.fn(),
    }),
    accountSummary: { textContent: '' },
    accountEmail: { textContent: '', style: {} },
    accountStatus: { textContent: '', style: {} },
    destinationSection: { style: {} },
    destinationCurrent: { textContent: '', dataset: {}, style: {} },
    destinationToggle: createPopupButton(),
    destinationMenu: { addEventListener: vi.fn(), style: {} },
    status: { textContent: '', style: {} },
    clearHighlightsButton: null,
    modal: null,
    modalMessage: null,
    modalConfirm: null,
    modalCancel: null,
  };
}

function configureDefaultPopupMocks(mockElements) {
  getElements.mockReturnValue(mockElements);
  setButtonState.mockImplementation((button, disabled) => {
    if (button) {
      button.disabled = disabled;
    }
  });

  checkSettings.mockResolvedValue({ valid: true });
  checkPageStatus.mockResolvedValue({
    success: true,
    statusKind: 'saved',
    isSaved: true,
    canSave: false,
    canSyncHighlights: true,
  });
  getPopupAccountState.mockResolvedValue({
    enabled: true,
    isLoggedIn: false,
    profile: null,
    transientRefreshError: false,
  });
  getDestinationState.mockResolvedValue({
    profiles: [{ id: 'default', name: 'Default' }],
    selectedProfileId: 'default',
    entitlement: { maxProfiles: 1 },
  });
}

function installChromePopupMocks() {
  globalThis.chrome = {
    tabs: {
      query: vi.fn().mockResolvedValue([{ id: 123, url: 'https://example.com' }]),
      sendMessage: vi.fn().mockResolvedValue({}),
      onActivated: { addListener: vi.fn() },
    },
    sidePanel: {
      open: vi.fn(),
    },
  };
  globalThis.window.close = vi.fn();
}

describe('popup.js Controller', () => {
  const setup = () => {
    const mockElements = createPopupMockElements();
    configureDefaultPopupMocks(mockElements);
    installChromePopupMocks();
    return { mockElements };
  };

  beforeEach(() => {
    vi.clearAllMocks();
    BUILD_ENV.ENABLE_ACCOUNT = true;
  });

  it('當設定有效且頁面已儲存時，應成功初始化', async () => {
    const { mockElements } = setup();
    await initPopup();

    expect(getElements).toHaveBeenCalled();
    expect(checkSettings).toHaveBeenCalled();
    expect(checkPageStatus).toHaveBeenCalledWith();
    expect(getPopupAccountState).toHaveBeenCalled();
    expect(getDestinationState).toHaveBeenCalled();
    expect(renderDestinationSelector).toHaveBeenCalledWith(
      mockElements,
      expect.objectContaining({ selectedProfileId: 'default' })
    );
    expect(updateUIForSavedPage).toHaveBeenCalledWith(mockElements, expect.anything());
  });

  it('初始化時應套用集中化管理的 popup 靜態文字', async () => {
    const { mockElements } = setup();
    await initPopup();

    expect(initializePopupStaticText).toHaveBeenCalledWith(mockElements);
  });

  it('account feature 開啟且未登入時，應顯示 popup account 入口', async () => {
    const { mockElements } = setup();
    await initPopup();

    expect(setAccountSectionVisible).toHaveBeenCalledWith(mockElements, true);
    expect(updateUIForLoggedOutAccount).toHaveBeenCalledWith(mockElements);
  });

  it('account 已登入時，應顯示已登入摘要', async () => {
    const { mockElements } = setup();
    const profile = {
      userId: 'u1',
      email: 'user@example.com',
      displayName: 'Test User',
      avatarUrl: null,
    };
    getPopupAccountState.mockResolvedValue({
      enabled: true,
      isLoggedIn: true,
      profile,
      transientRefreshError: false,
    });

    await initPopup();

    expect(setAccountSectionVisible).toHaveBeenCalledWith(mockElements, true);
    expect(updateUIForLoggedInAccount).toHaveBeenCalledWith(mockElements, profile, {
      transientRefreshError: false,
    });
  });

  it('account feature 關閉時，應隱藏 popup account 區塊', async () => {
    const { mockElements } = setup();
    BUILD_ENV.ENABLE_ACCOUNT = false;

    await initPopup();

    expect(setAccountSectionVisible).toHaveBeenCalledWith(mockElements, false);
    expect(updateUIForLoggedOutAccount).not.toHaveBeenCalled();
    expect(updateUIForLoggedInAccount).not.toHaveBeenCalled();
  });

  it('當頁面狀態為未儲存或已刪除時，應初始化未儲存的 UI', async () => {
    const { mockElements } = setup();
    checkPageStatus.mockResolvedValue({
      success: true,
      statusKind: 'deleted_remote',
      isSaved: false,
      canSave: true,
      canSyncHighlights: false,
      wasDeleted: true,
      stableUrl: 'https://example.com/deleted',
    });

    await initPopup();

    expect(updateUIForUnsavedPage).toHaveBeenCalledWith(
      mockElements,
      expect.objectContaining({
        isSaved: false,
        wasDeleted: true,
      })
    );
    expect(updateUIForSavedPage).not.toHaveBeenCalled();
  });

  it('初始化保存目標失敗時應只記錄 sanitized logging context', async () => {
    setup();
    const rawError = new Error(
      'backend leaked token secret_abc and url https://example.com/private?token=secret'
    );
    getDestinationState.mockRejectedValue(rawError);

    await initPopup();

    expect(Logger.warn).toHaveBeenCalledWith('[Popup] Failed to initialize destination selector', {
      action: 'initDestinationSelector',
      result: 'failure',
      sanitizedError: 'UNKNOWN_ERROR',
    });
    expect(Logger.warn).not.toHaveBeenCalledWith(
      '[Popup] Failed to initialize destination selector',
      { error: rawError }
    );
  });

  it('初始化保存狀態成功時應避免記錄 raw pageStatus payload', async () => {
    setup();
    checkPageStatus.mockResolvedValue({
      success: true,
      statusKind: 'saved',
      isSaved: true,
      canSave: false,
      canSyncHighlights: true,
      notionPageId: 'notion-page-123',
      notionUrl: 'https://notion.so/private?token=secret',
      stableUrl: 'https://example.com/private?email=user@example.com',
      title: 'Sensitive page title',
    });

    await initPopup();

    expect(Logger.success).toHaveBeenCalledWith('[Popup] Initialization complete', {
      action: 'initializePageStatus',
      result: 'success',
      pageStatusId: 'notion-page-123',
      statusCode: 'saved',
    });

    const successCall = Logger.success.mock.calls.find(
      ([message]) => message === '[Popup] Initialization complete'
    );
    expect(successCall?.[1]).not.toHaveProperty('pageStatus');
    expect(JSON.stringify(successCall?.[1])).not.toContain('Sensitive page title');
    expect(JSON.stringify(successCall?.[1])).not.toContain('token=secret');
    expect(JSON.stringify(successCall?.[1])).not.toContain('user@example.com');
  });

  it.each([
    {
      name: '當缺少 API Key 時應正確處理',
      settings: {
        valid: false,
        apiKey: undefined,
        dataSourceId: undefined,
        missingReason: 'missing_auth',
      },
      expectedMessage: ERROR_MESSAGES.USER_MESSAGES.SETUP_KEY_NOT_CONFIGURED,
      expectPrimaryActionsDisabled: true,
    },
    {
      name: '當已有 API Key 但缺少 Data Source ID 時應正確處理',
      settings: {
        valid: false,
        apiKey: 'test-api-key',
        dataSourceId: undefined,
        missingReason: 'missing_data_source',
      },
      expectedMessage: ERROR_MESSAGES.USER_MESSAGES.SETUP_MISSING_DATA_SOURCE,
      expectPrimaryActionsDisabled: true,
    },
    {
      name: '當 OAuth 已連接但缺少保存目標時應顯示保存目標提示而非 API Key 提示',
      settings: {
        valid: false,
        apiKey: undefined,
        dataSourceId: undefined,
        missingReason: 'missing_data_source',
        authMode: 'oauth',
        hasOAuthToken: true,
      },
      expectedMessage: ERROR_MESSAGES.USER_MESSAGES.SETUP_MISSING_DATA_SOURCE,
      unexpectedMessage: ERROR_MESSAGES.USER_MESSAGES.SETUP_KEY_NOT_CONFIGURED,
    },
  ])(
    '$name',
    async ({ settings, expectedMessage, unexpectedMessage, expectPrimaryActionsDisabled }) => {
      const { mockElements } = setup();
      checkSettings.mockResolvedValue(settings);

      await initPopup();

      expect(setStatus).toHaveBeenCalledWith(
        mockElements,
        expect.stringContaining(expectedMessage),
        '',
        'error'
      );
      if (unexpectedMessage) {
        expect(setStatus).not.toHaveBeenCalledWith(
          mockElements,
          expect.stringContaining(unexpectedMessage),
          '',
          'error'
        );
      }
      if (expectPrimaryActionsDisabled) {
        expect(setButtonState).toHaveBeenCalledWith(mockElements.saveButton, true);
        expect(setButtonState).toHaveBeenCalledWith(mockElements.highlightButton, true);
      }
    }
  );

  it('initPopup 頂層初始化失敗時應顯示 fallback UI 並禁用主要操作', async () => {
    const { mockElements } = setup();
    checkSettings.mockRejectedValue(new Error('settings load leaked secret_token'));

    await expect(initPopup()).resolves.toBeUndefined();

    expect(Logger.error).toHaveBeenCalledWith('[Popup] Initialization failed', {
      action: 'initPopup',
      result: 'failure',
      sanitizedError: 'UNKNOWN_ERROR',
    });
    expect(setStatus).toHaveBeenCalledWith(
      mockElements,
      expect.stringContaining('發生未知錯誤'),
      '#d63384'
    );
    expect(setButtonState).toHaveBeenCalledWith(mockElements.saveButton, true);
    expect(setButtonState).toHaveBeenCalledWith(mockElements.highlightButton, true);
  });

  it('初始化失敗時應正確處理錯誤', async () => {
    setup();
    checkPageStatus.mockRejectedValue(new Error('Init failed'));

    await initPopup();

    expect(Logger.error).toHaveBeenCalled();
    // 錯誤訊息經過 sanitizeApiError 清洗後再由 ErrorHandler.formatUserMessage 轉換
    // 'Init failed' 不匹配任何已知模式，會返回預設錯誤訊息
    expect(setStatus).toHaveBeenCalledWith(
      expect.anything(),
      expect.stringContaining('發生未知錯誤'),
      expect.anything()
    );
  });

  it('應建立事件監聽器', async () => {
    const { mockElements } = setup();
    await initPopup();

    expect(mockElements.saveButton.addEventListener).toHaveBeenCalledWith(
      'click',
      expect.any(Function)
    );
    expect(mockElements.highlightButton.addEventListener).toHaveBeenCalledWith(
      'click',
      expect.any(Function)
    );
    expect(mockElements.manageButton.addEventListener).toHaveBeenCalledWith(
      'click',
      expect.any(Function)
    );
    expect(mockElements.openNotionButton.addEventListener).toHaveBeenCalledWith(
      'click',
      expect.any(Function)
    );
    expect(mockElements.accountButton.addEventListener).toHaveBeenCalledWith(
      'click',
      expect.any(Function)
    );
  });

  describe('舊版未決保存', () => {
    const recovery = {
      operationId: 'pending',
      targetProfileId: 'worker-profile',
      stableUrl: 'https://example.com',
    };
    const recover = mockPopupActionsModule.recoverLegacyManagedSave;

    function setupRecovery() {
      const { mockElements } = setup();
      checkPageStatus.mockResolvedValue({
        success: true,
        statusKind: 'unsaved',
        stableUrl: recovery.stableUrl,
        legacyManagedSaveRecovery: { ...recovery, hasPreviousPage: false },
      });
      Object.assign(mockElements, {
        legacySaveRecovery: { hidden: false, dataset: { ...recovery } },
        legacySaveRecoveryUrl: { value: ' https://notion.so/page ' },
        legacySaveRecoveryAcknowledge: createPopupButton({ checked: false }),
        legacySaveRecoveryBindButton: createPopupButton(),
        legacySaveRecoveryCreateButton: createPopupButton({ disabled: true }),
      });
      return mockElements;
    }

    it('單一目的地無須切換選單即可補綁，未授權仍禁用保存與標註', async () => {
      const elements = setupRecovery();
      checkSettings.mockResolvedValue({ valid: false, missingReason: 'missing_auth' });
      recover.mockResolvedValue({ success: true, notionUrl: 'https://notion.so/page' });
      updateUIForSavedPage.mockImplementationOnce(ui => {
        ui.highlightButton.disabled = false;
      });
      await initPopup();
      expect(mockPopupUiModule.showLegacySaveRecovery).toHaveBeenCalledWith(elements, {
        ...recovery,
        hasPreviousPage: false,
      });
      await triggerEvent(elements.legacySaveRecoveryBindButton);
      expect(recover).toHaveBeenCalledWith({
        ...recovery,
        mode: 'bind',
        profileId: 'default',
        notionPageUrl: 'https://notion.so/page',
      });
      expect(elements.highlightButton.disabled).toBe(true);
      expect(elements.saveButton.disabled).toBe(true);
      expect(checkPageStatus).toHaveBeenCalledTimes(1);
    });

    it('明選其他目的地後可保存，並傳送 explicit selection', async () => {
      const elements = setupRecovery();
      await initPopup();
      expect(elements.saveButton.disabled).toBe(true);
      const menuClick = elements.destinationMenu.addEventListener.mock.calls.find(
        ([event]) => event === 'click'
      )[1];

      await menuClick({ target: { dataset: { profileId: 'other' } } });

      expect(elements.saveButton.style.display).toBe('block');
      expect(elements.saveButton.disabled).toBe(false);
      expect(setPopupTempProfile).toHaveBeenCalledWith('other');
      await triggerEvent(elements.saveButton);
      expect(savePage).toHaveBeenCalledWith('other', true);
    });

    it('確認重複風險才建立，處理期間不得重複提交或切換目的地', async () => {
      const elements = setupRecovery();
      const pending = createDeferred();
      recover.mockReturnValue(pending.promise);
      await initPopup();
      const ack = elements.legacySaveRecoveryAcknowledge;
      await triggerEvent(elements.legacySaveRecoveryCreateButton);
      expect(recover).not.toHaveBeenCalled();
      ack.checked = true;
      await triggerEvent(ack, 'change');
      expect(elements.legacySaveRecoveryCreateButton.disabled).toBe(false);
      const first = triggerEvent(elements.legacySaveRecoveryCreateButton);
      await triggerEvent(ack, 'change');
      await triggerEvent(elements.legacySaveRecoveryBindButton);
      const menuClick = elements.destinationMenu.addEventListener.mock.calls.find(
        ([event]) => event === 'click'
      )[1];
      setPopupTempProfile.mockClear();
      renderDestinationSelector.mockClear();
      await menuClick({ target: { dataset: { profileId: 'other' } } });
      expect(setPopupTempProfile).not.toHaveBeenCalled();
      expect(renderDestinationSelector).not.toHaveBeenCalled();
      expect(elements.legacySaveRecoveryCreateButton.disabled).toBe(true);
      expect(elements.destinationToggle.disabled).toBe(true);
      expect(recover).toHaveBeenCalledExactlyOnceWith({
        ...recovery,
        mode: 'create',
        profileId: 'default',
        acknowledgeDuplicateRisk: true,
      });
      pending.resolve({ success: false, errorCode: 'LEGACY_MANAGED_SAVE_STALE' });
      await first;
      await flushAsyncHandlers();
      expect(setStatus).toHaveBeenLastCalledWith(
        elements,
        UI_MESSAGES.POPUP.LEGACY_SAVE_RECOVERY_STALE,
        '',
        'error'
      );
      expect(ack.checked).toBe(false);
      expect(elements.destinationToggle.disabled).toBe(false);
      expect(elements.legacySaveRecoveryCreateButton.disabled).toBe(true);
    });

    it('復原建立只寫入部分內容時提示檢查新頁，不顯示為完整成功', async () => {
      const elements = setupRecovery();
      recover.mockResolvedValue({
        success: true,
        partial: true,
        notionUrl: 'https://notion.so/page',
      });
      await initPopup();
      const ack = elements.legacySaveRecoveryAcknowledge;
      ack.checked = true;
      await triggerEvent(ack, 'change');
      await triggerEvent(elements.legacySaveRecoveryCreateButton);
      expect(updateUIForSavedPage).toHaveBeenCalled();
      expect(setStatus).toHaveBeenLastCalledWith(
        elements,
        UI_MESSAGES.POPUP.LEGACY_SAVE_RECOVERY_PARTIAL,
        '',
        'pending'
      );
    });

    it('無可用目的地時提示設定，不送出請求', async () => {
      const elements = setupRecovery();
      getDestinationState.mockResolvedValue({ profiles: [], selectedProfileId: null });
      await initPopup();
      await triggerEvent(elements.legacySaveRecoveryBindButton);
      expect(recover).not.toHaveBeenCalled();
      expect(setStatus).toHaveBeenLastCalledWith(
        elements,
        ERROR_MESSAGES.USER_MESSAGES.SETUP_MISSING_DATA_SOURCE,
        '',
        'error'
      );
    });

    it('授權有效時補綁成功會顯示確認狀態', async () => {
      const elements = setupRecovery();
      recover.mockResolvedValue({ success: true, notionUrl: 'https://notion.so/recovered' });
      await initPopup();
      await triggerEvent(elements.legacySaveRecoveryBindButton);
      expect(setStatus).toHaveBeenLastCalledWith(
        elements,
        UI_MESSAGES.POPUP.LEGACY_SAVE_RECOVERY_BOUND,
        '',
        'success'
      );
    });

    it.each([
      ['INVALID_NOTION_PAGE_URL', UI_MESSAGES.POPUP.LEGACY_SAVE_RECOVERY_INVALID_URL],
      [
        'LEGACY_MANAGED_SAVE_LOCAL_DESTINATION_REQUIRED',
        ERROR_MESSAGES.USER_MESSAGES.SETUP_MISSING_DATA_SOURCE,
      ],
      ['LEGACY_MANAGED_SAVE_RECOVERY_FAILED', undefined],
    ])('復原失敗 %s 顯示錯誤，保留復原面板並還原控制項', async (errorCode, message) => {
      const elements = setupRecovery();
      recover.mockResolvedValue({ success: false, errorCode });
      await initPopup();
      await triggerEvent(elements.legacySaveRecoveryBindButton);
      expect(setStatus).toHaveBeenLastCalledWith(
        elements,
        message || expect.any(String),
        '',
        'error'
      );
      expect(mockPopupUiModule.showLegacySaveRecovery).not.toHaveBeenCalledWith(elements, null);
      expect(elements.legacySaveRecoveryBindButton.disabled).toBe(false);
      expect(elements.legacySaveRecoveryCreateButton.disabled).toBe(true);
    });
  });

  describe('Event Handlers', () => {
    it('點擊 saveButton 時應保存頁面', async () => {
      const { mockElements } = setup();
      await initPopup();

      const saveResponse = {
        success: true,
        statusKind: 'saved',
        isSaved: true,
        canSave: false,
        canSyncHighlights: true,
        url: 'https://notion.so/page',
        notionUrl: 'https://notion.so/page',
        notionPageId: 'page-123',
      };
      savePage.mockResolvedValue(saveResponse);
      formatSaveSuccessMessage.mockReturnValueOnce(['儲存成功！']);

      await triggerEvent(mockElements.saveButton);

      expect(setStatus).toHaveBeenCalledWith(mockElements, UI_MESSAGES.POPUP.SAVING);
      expect(setStatus).toHaveBeenCalledWith(mockElements, ['儲存成功！'], '', 'success');
      expect(savePage).toHaveBeenCalledWith('default', false);
      expect(formatSaveSuccessMessage).toHaveBeenCalled();
      expect(updateUIForSavedPage).toHaveBeenCalledWith(mockElements, saveResponse);
    });

    it('保存成功但目前分頁缺少 tab id 時不應發送 toolbar 訊息', async () => {
      const { mockElements } = setup();
      await initPopup();
      savePage.mockResolvedValue({
        success: true,
        statusKind: 'saved',
        isSaved: true,
        canSave: false,
        canSyncHighlights: true,
        url: 'https://notion.so/page',
      });
      globalThis.chrome.tabs.query.mockResolvedValueOnce([{ url: 'https://example.com' }]);

      await triggerEvent(mockElements.saveButton);

      expect(globalThis.chrome.tabs.sendMessage).not.toHaveBeenCalled();
      expect(updateUIForSavedPage).toHaveBeenCalledWith(
        mockElements,
        expect.objectContaining({ success: true })
      );
    });

    it('保存成功但 toolbar 訊息發送失敗時應記錄警告且不中斷保存流程', async () => {
      const { mockElements } = setup();
      const toolbarError = new Error('receiving end does not exist');
      await initPopup();
      savePage.mockResolvedValue({
        success: true,
        statusKind: 'saved',
        isSaved: true,
        canSave: false,
        canSyncHighlights: true,
        url: 'https://notion.so/page',
      });
      globalThis.chrome.tabs.sendMessage.mockRejectedValueOnce(toolbarError);

      await triggerEvent(mockElements.saveButton);

      expect(Logger.warn).toHaveBeenCalledWith(ERROR_MESSAGES.TECHNICAL.TOOLBAR_SHOW_FAILED, {
        action: 'showFloatingRail',
        result: 'failed',
        error: toolbarError,
      });
      expect(updateUIForSavedPage).toHaveBeenCalledWith(
        mockElements,
        expect.objectContaining({ success: true })
      );
    });

    it('保存按鈕延遲結束後應重新啟用', async () => {
      vi.useFakeTimers();
      const { mockElements } = setup();
      await initPopup();
      savePage.mockResolvedValue({ success: false, error: 'Save failed' });

      await triggerEvent(mockElements.saveButton);
      vi.advanceTimersByTime(3000);

      expect(setButtonState).toHaveBeenCalledWith(mockElements.saveButton, false);
      vi.useRealTimers();
    });

    it('點擊 saveButton 失敗時應顯示錯誤', async () => {
      const { mockElements } = setup();
      await initPopup();

      savePage.mockResolvedValue({ success: false, error: 'Save failed' });

      await triggerEvent(mockElements.saveButton);

      expect(setStatus).toHaveBeenCalledWith(mockElements, expect.stringContaining('發生未知錯誤'));
    });

    it.each([
      {
        name: '當頁面已保存時，點擊 highlightButton 應啟動標註',
        pageStatus: { isSaved: true },
        expectedStatus: UI_MESSAGES.POPUP.HIGHLIGHT_STARTING,
      },
      {
        name: '即使頁面未保存，點擊 highlightButton 也應啟動標註',
        pageStatus: { isSaved: false },
        expectedStatus: UI_MESSAGES.POPUP.HIGHLIGHT_ACTIVATED,
      },
    ])('$name', async ({ pageStatus, expectedStatus }) => {
      const { mockElements } = setup();
      await initPopup();
      checkPageStatus.mockResolvedValue(pageStatus);
      startHighlight.mockResolvedValue({ success: true });

      await triggerEvent(mockElements.highlightButton);

      expect(startHighlight).toHaveBeenCalled();
      expect(setStatus).toHaveBeenCalledWith(mockElements, expect.stringContaining(expectedStatus));
    });

    it('highlight 啟動失敗時應顯示錯誤並記錄 structured context', async () => {
      const { mockElements } = setup();
      await initPopup();
      startHighlight.mockResolvedValue({ success: false, error: 'Highlight failed' });

      await triggerEvent(mockElements.highlightButton);

      expect(setStatus).toHaveBeenCalledWith(
        mockElements,
        expect.stringContaining(UI_MESSAGES.POPUP.HIGHLIGHT_FAILED_PREFIX)
      );
      expect(Logger.error).toHaveBeenCalledWith('Failed to start highlight mode', {
        action: 'startHighlight',
        error: 'UNKNOWN_ERROR',
      });
    });

    it('highlight 啟動失敗且 error 為 object 時，應記錄 sanitized error 避免 [object Object]', async () => {
      const { mockElements } = setup();
      await initPopup();
      startHighlight.mockResolvedValue({
        success: false,
        error: { code: 'network_error', message: 'debug detail' },
      });

      await triggerEvent(mockElements.highlightButton);

      expect(Logger.error).toHaveBeenCalledWith('Failed to start highlight mode', {
        action: 'startHighlight',
        error: 'NETWORK_ERROR',
      });
    });

    it('highlight 成功後應延遲關閉 popup 並重新啟用按鈕', async () => {
      vi.useFakeTimers();
      const { mockElements } = setup();
      await initPopup();
      startHighlight.mockResolvedValue({ success: true });

      await triggerEvent(mockElements.highlightButton);
      vi.advanceTimersByTime(1000);

      expect(globalThis.window.close).toHaveBeenCalled();

      vi.advanceTimersByTime(1000);
      expect(setButtonState).toHaveBeenCalledWith(mockElements.highlightButton, false);
      vi.useRealTimers();
    });

    it('點擊 openNotionButton 時應開啟 notion 頁面', async () => {
      const { mockElements } = setup();
      await initPopup();
      openNotionPage.mockResolvedValue({ success: true });

      await triggerEvent(mockElements.openNotionButton);

      expect(openNotionPage).toHaveBeenCalledWith('https://notion.so/new');
    });

    it('點擊 openNotionButton 開啟失敗時應顯示錯誤並記錄', async () => {
      const { mockElements } = setup();
      await initPopup();
      openNotionPage.mockResolvedValue({ success: false, error: 'Invalid Notion URL' });

      await triggerEvent(mockElements.openNotionButton);

      expect(setStatus).toHaveBeenCalledWith(
        mockElements,
        expect.stringContaining('資料驗證失敗'),
        '',
        'error'
      );
      expect(Logger.error).toHaveBeenCalledWith('Failed to open Notion page', {
        action: 'openNotionPage',
        error: 'Invalid Notion URL',
      });
    });

    it('當前分頁存在時，點擊 manageButton 應開啟側邊欄並關閉 popup', async () => {
      const { mockElements } = setup();
      getActiveTab.mockResolvedValue({ id: 777, url: 'https://example.com' });
      await initPopup();

      await triggerEvent(mockElements.manageButton);

      expect(globalThis.chrome.sidePanel.open).toHaveBeenCalledWith({ tabId: 777 });
      expect(globalThis.window.close).toHaveBeenCalled();
    });

    it.each([
      {
        name: 'tabs.onActivated 觸發後應直接使用 activeInfo.tabId 開啟側邊欄',
        activeInfo: { tabId: 888, windowId: 10 },
        expectedTabId: 888,
        expectNoTabQuery: true,
      },
      {
        name: 'tabs.onActivated 觸發於其他 window 時不應覆蓋 popup 的 currentTab',
        activeInfo: { tabId: 888, windowId: 20 },
        expectedTabId: 777,
      },
    ])('$name', async ({ activeInfo, expectedTabId, expectNoTabQuery }) => {
      const { mockElements } = setup();
      getActiveTab.mockResolvedValue({ id: 777, windowId: 10, url: 'https://example.com/old' });
      await initPopup();
      if (expectNoTabQuery) {
        globalThis.chrome.tabs.query.mockClear();
      }

      const [onActivatedHandler] = globalThis.chrome.tabs.onActivated.addListener.mock.calls[0];
      await onActivatedHandler(activeInfo);
      await triggerEvent(mockElements.manageButton);

      if (expectNoTabQuery) {
        expect(globalThis.chrome.tabs.query).not.toHaveBeenCalled();
      }
      expect(globalThis.chrome.sidePanel.open).toHaveBeenCalledWith({ tabId: expectedTabId });
    });

    it('當前分頁不可用時，點擊 manageButton 應顯示錯誤', async () => {
      const { mockElements } = setup();
      getActiveTab.mockResolvedValue(null);
      await initPopup();

      await triggerEvent(mockElements.manageButton);

      expect(setStatus).toHaveBeenCalledWith(
        mockElements,
        UI_MESSAGES.POPUP.SIDE_PANEL_UNAVAILABLE,
        '#d63384'
      );
      expect(globalThis.chrome.sidePanel.open).not.toHaveBeenCalled();
      expect(globalThis.window.close).not.toHaveBeenCalled();
    });

    it('缺少 clear-highlights 相關 UI 控制項時也應容錯處理', async () => {
      const { mockElements } = setup();

      await expect(initPopup()).resolves.toBeUndefined();

      expect(mockElements.clearHighlightsButton).toBeNull();
      expect(mockElements.modal).toBeNull();
      expect(mockElements.modalConfirm).toBeNull();
      expect(mockElements.modalCancel).toBeNull();
    });

    it('account feature 關閉時點擊 accountButton 應直接返回', async () => {
      const { mockElements } = setup();
      BUILD_ENV.ENABLE_ACCOUNT = false;
      await initPopup();
      getPopupAccountState.mockClear();

      await triggerEvent(mockElements.accountButton);

      expect(getPopupAccountState).not.toHaveBeenCalled();
      expect(startAccountLogin).not.toHaveBeenCalled();
      expect(openAccountManagement).not.toHaveBeenCalled();
      expect(setAccountStatusError).not.toHaveBeenCalled();
    });

    it('未登入時點擊 accountButton 應啟動登入流程', async () => {
      const { mockElements } = setup();
      startAccountLogin.mockResolvedValue({ success: true });
      await initPopup();

      await triggerEvent(mockElements.accountButton);

      expect(startAccountLogin).toHaveBeenCalled();
      expect(openAccountManagement).not.toHaveBeenCalled();
    });

    it('accountButton 非同步操作期間應禁用並阻止重複點擊', async () => {
      const { mockElements } = setup();
      const loginStart = createDeferred();
      startAccountLogin.mockReturnValue(loginStart.promise);
      await initPopup();

      const firstClick = triggerEvent(mockElements.accountButton);
      await flushAsyncHandlers();

      expect(setButtonState).toHaveBeenCalledWith(mockElements.accountButton, true);
      expect(mockElements.accountButton.disabled).toBe(true);

      const secondClick = triggerEvent(mockElements.accountButton);
      await flushAsyncHandlers();

      expect(startAccountLogin).toHaveBeenCalledTimes(1);

      loginStart.resolve({ success: true });
      await Promise.all([firstClick, secondClick]);

      expect(setButtonState).toHaveBeenLastCalledWith(mockElements.accountButton, false);
      expect(mockElements.accountButton.disabled).toBe(false);
    });

    it('已登入時點擊 accountButton 應開啟帳號管理', async () => {
      const { mockElements } = setup();
      const profile = {
        userId: 'u1',
        email: 'user@example.com',
        displayName: 'Test User',
        avatarUrl: null,
      };
      getPopupAccountState.mockResolvedValue({
        enabled: true,
        isLoggedIn: true,
        profile,
        transientRefreshError: false,
      });
      openAccountManagement.mockResolvedValue({ success: true });

      await initPopup();
      await triggerEvent(mockElements.accountButton);

      expect(openAccountManagement).toHaveBeenCalled();
      expect(startAccountLogin).not.toHaveBeenCalled();
    });

    it('登入流程失敗時應把錯誤顯示在 account 狀態區', async () => {
      const { mockElements } = setup();
      startAccountLogin.mockResolvedValue({ success: false, error: '登入設定異常，請稍後再試' });
      await initPopup();

      await triggerEvent(mockElements.accountButton);

      expect(setStatus).not.toHaveBeenCalledWith(
        mockElements,
        expect.stringContaining('登入設定異常，請稍後再試')
      );
      expect(setAccountStatusError).toHaveBeenCalledWith(mockElements, '登入設定異常，請稍後再試');
      expect(updateUIForLoggedOutAccount).toHaveBeenCalledWith(mockElements);
    });

    it('登入流程未回傳結果時應顯示預設登入錯誤且不拋出 TypeError', async () => {
      const { mockElements } = setup();
      startAccountLogin.mockResolvedValue(undefined);
      await initPopup();

      await expect(triggerEvent(mockElements.accountButton)).resolves.toBeUndefined();

      expect(setAccountStatusError).toHaveBeenCalledWith(
        mockElements,
        UI_MESSAGES.ACCOUNT.LOGIN_PAGE_OPEN_FAILED
      );
    });

    it('帳號管理未回傳結果時應顯示預設管理錯誤且不拋出 TypeError', async () => {
      const { mockElements } = setup();
      getPopupAccountState.mockResolvedValue({
        enabled: true,
        isLoggedIn: true,
        profile: { email: 'user@example.com' },
        transientRefreshError: false,
      });
      openAccountManagement.mockResolvedValue(undefined);
      await initPopup();

      await expect(triggerEvent(mockElements.accountButton)).resolves.toBeUndefined();

      expect(setAccountStatusError).toHaveBeenCalledWith(
        mockElements,
        UI_MESSAGES.ACCOUNT.ACCOUNT_MANAGEMENT_OPEN_FAILED
      );
    });

    it('帳號管理失敗時應顯示回傳的錯誤', async () => {
      const { mockElements } = setup();
      getPopupAccountState.mockResolvedValue({
        enabled: true,
        isLoggedIn: true,
        profile: { email: 'user@example.com' },
        transientRefreshError: false,
      });
      openAccountManagement.mockResolvedValue({ success: false, error: '無法開啟帳號管理頁' });
      await initPopup();

      await triggerEvent(mockElements.accountButton);

      expect(setAccountStatusError).toHaveBeenCalledWith(mockElements, '無法開啟帳號管理頁');
    });

    it('點擊 destinationToggle 時應切換 menu 顯示與 aria-expanded', async () => {
      const { mockElements } = setup();
      mockElements.destinationToggle.setAttribute = vi.fn();
      await initPopup();

      await triggerEvent(mockElements.destinationToggle);
      expect(mockElements.destinationMenu.style.display).toBe('block');
      expect(mockElements.destinationToggle.setAttribute).toHaveBeenCalledWith(
        'aria-expanded',
        'true'
      );

      await triggerEvent(mockElements.destinationToggle);
      expect(mockElements.destinationMenu.style.display).toBe('none');
      expect(mockElements.destinationToggle.setAttribute).toHaveBeenCalledWith(
        'aria-expanded',
        'false'
      );
    });

    it('點擊 destinationMenu profile item 時應更新 selected profile 並重渲染 selector', async () => {
      const { mockElements } = setup();
      getDestinationState.mockResolvedValue({
        profiles: [
          { id: 'default', name: 'Default' },
          { id: 'work', name: 'Work' },
        ],
        selectedProfileId: 'default',
        entitlement: { maxProfiles: 2 },
      });
      await initPopup();

      const handler = mockElements.destinationMenu.addEventListener.mock.calls.find(
        call => call[0] === 'click'
      )[1];
      await handler({ target: { dataset: { profileId: 'work' } } });

      expect(renderDestinationSelector).toHaveBeenLastCalledWith(mockElements, {
        profiles: [
          { id: 'default', name: 'Default' },
          { id: 'work', name: 'Work' },
        ],
        selectedProfileId: 'work',
      });
      expect(setPopupTempProfile).toHaveBeenCalledWith('work');

      savePage.mockResolvedValue({ success: false, error: 'Save failed' });
      await triggerEvent(mockElements.saveButton);
      expect(savePage).toHaveBeenCalledWith('work', true);
    });
  });
});
