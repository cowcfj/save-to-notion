/**
 * @vitest-environment jsdom
 */

import {
  createSaveHandlersTestContext,
  setupDefaultActionMocks,
  validSender,
} from './saveHandlers.shared.js';
import { buildCreatePageResult, buildSavedPageData } from './saveHandlersTestHarness.js';
import {
  expectActionResponseDeclares,
  expectMessageBusResponseContract,
  getLastResponse,
  loadMessageBusContract,
} from './messageBusContractTestUtils.js';

const SAVE_SUCCESS_CONTRACT_FIELDS = [
  'success',
  'statusKind',
  'canSave',
  'canSyncHighlights',
  'notionPageId',
  'notionUrl',
];
const MANAGED_SAVE_FAILURE_FIELDS = ['success', 'operationId', 'appendResult', 'errorCode'];

const CHECK_STATUS_CONTRACT_FIELDS = [
  'success',
  'statusKind',
  'canSave',
  'canSyncHighlights',
  'notionPageId',
  'notionUrl',
];

const OPEN_NOTION_PAGE_CONTRACT_FIELDS = ['success', 'tabId'];
const OPEN_NOTION_PAGE_ERROR_FIELDS = ['success', 'error'];

function createRailSender() {
  return {
    id: 'mock-extension-id',
    url: 'https://example.com',
    tab: { id: 1, url: 'https://example.com' },
  };
}

function expectSaveResponseContract(actionName, declaredFields, response) {
  expectMessageBusResponseContract({
    group: 'save',
    actionName,
    declaredFields,
    response,
  });
}

function expectSavePageContract(response) {
  expectSaveResponseContract('savePage', SAVE_SUCCESS_CONTRACT_FIELDS, response);
}

function expectCheckPageStatusContract(response) {
  expectSaveResponseContract('checkPageStatus', CHECK_STATUS_CONTRACT_FIELDS, response);
}

function expectRailSaveContract(response) {
  expectSaveResponseContract('SAVE_PAGE_FROM_RAIL', SAVE_SUCCESS_CONTRACT_FIELDS, response);
}

function expectOpenNotionPageContract(response, fields) {
  expectSaveResponseContract('openNotionPage', fields, response);
}

function expectSavedStatusResponse(response, { notionPageId, notionUrl }) {
  expect(response).toEqual(
    expect.objectContaining({
      success: true,
      statusKind: 'saved',
      canSave: false,
      canSyncHighlights: true,
      notionPageId,
      notionUrl,
    })
  );
}

function expectStringErrorResponse(response, extraFields = {}) {
  expect(response).toEqual(
    expect.objectContaining({
      success: false,
      error: expect.any(String),
      ...extraFields,
    })
  );
}

function expectOpenTabResponse(response, tabId) {
  expect(response).toEqual(
    expect.objectContaining({
      success: true,
      tabId,
    })
  );
}

describe('saveHandlers message_bus.json response contracts', () => {
  const context = createSaveHandlersTestContext();
  const successfulCreateCases = [
    {
      name: 'savePage successful create response matches canonical save contract fields',
      action: sendResponse => context.handlers.savePage({}, validSender, sendResponse),
      assertContract: expectSavePageContract,
      notionPageId: 'new-page-123',
      notionUrl: 'https://notion.so/new-page-123',
    },
    {
      name: 'SAVE_PAGE_FROM_RAIL successful create response is compatible with canonical save shape',
      action: sendResponse =>
        context.handlers.SAVE_PAGE_FROM_RAIL({}, createRailSender(), sendResponse),
      assertContract: expectRailSaveContract,
      notionPageId: 'rail-page-123',
      notionUrl: 'https://notion.so/rail-page-123',
    },
  ];

  beforeEach(() => {
    setupDefaultActionMocks(context.mockServices);
  });

  test('managed partial response exposes operation identity and continuation progress', async () => {
    context.mockServices.tabService.resolveTabUrl.mockResolvedValue({
      stableUrl: 'https://example.com',
      originalUrl: 'https://example.com',
      migrated: false,
      hasStableUrl: true,
    });
    context.mockServices.destinationProfileResolver.resolveProfileForSave.mockResolvedValue({
      id: 'managed-profile',
      managedProfileId: 'managed-server-profile',
      managedStorageEnabled: true,
      notionDataSourceId: 'parent',
      notionDataSourceType: 'database',
    });
    context.mockServices.storageService.getSavedPageData.mockResolvedValue({
      notionPageId: 'existing-page',
      destinationProfileId: 'another-profile',
    });
    context.mockServices.storageService.setSavedPageData.mockImplementation(async (_url, updater) =>
      updater({
        notionPageId: null,
        managedOperationId: 'managed-operation-1',
        managedOperationProfileId: 'managed-server-profile',
      })
    );
    context.mockServices.notionProxyClient.save.mockResolvedValue({
      outcome: 'partial',
      page_id: 'partial-page',
      url: 'https://notion.so/partial-page',
      next_block_index: 25,
    });
    const sendResponse = vi.fn();
    await context.handlers.savePage({}, validSender, sendResponse);

    const response = getLastResponse(sendResponse);
    expect(response).toEqual(
      expect.objectContaining({
        success: false,
        operationId: expect.any(String),
        appendResult: expect.objectContaining({
          success: false,
          outcome: 'partial',
          nextBlockIndex: 25,
        }),
      })
    );
    expectMessageBusResponseContract({
      group: 'save',
      actionName: 'savePage',
      declaredFields: MANAGED_SAVE_FAILURE_FIELDS,
      response,
    });
  });

  test('contract helper reports missing save action by name', () => {
    expect(() => expectActionResponseDeclares('save', 'missingSaveAction', ['success'])).toThrow(
      /missingSaveAction/
    );
  });

  test.each(successfulCreateCases)(
    '$name',
    async ({ action, assertContract, notionPageId, notionUrl }) => {
      expect.hasAssertions();
      const sendResponse = vi.fn();
      context.mockServices.storageService.getSavedPageData.mockResolvedValue(null);
      context.mockServices.notionService.createPage.mockResolvedValue(
        buildCreatePageResult({
          pageId: notionPageId,
          url: notionUrl,
        })
      );

      await action(sendResponse);

      const response = getLastResponse(sendResponse);
      assertContract(response);
      expectSavedStatusResponse(response, { notionPageId, notionUrl });
    }
  );

  test('savePage destination failure keeps error envelope contract', async () => {
    const sendResponse = vi.fn();
    context.mockServices.destinationProfileResolver.resolveProfileForSave.mockRejectedValue(
      new Error('找不到目的地：missing')
    );

    await context.handlers.savePage({ profileId: 'missing' }, validSender, sendResponse);

    const response = getLastResponse(sendResponse);
    const messageBus = loadMessageBusContract();
    expect(messageBus.actions.save.savePage.response).toHaveProperty('error');
    expect(messageBus.actions.save.savePage.response).toHaveProperty('errorCode');
    expectStringErrorResponse(response, { errorCode: 'DESTINATION_PROFILE_NOT_FOUND' });
  });

  test('checkPageStatus saved response matches status contract fields', async () => {
    expect.hasAssertions();
    const sendResponse = vi.fn();
    context.mockServices.storageService.getSavedPageData.mockResolvedValue(
      buildSavedPageData({
        notionPageId: 'saved-page-123',
        notionUrl: 'https://notion.so/saved-page-123',
        title: 'Saved Page',
        lastVerifiedAt: Date.now(),
      })
    );

    await context.handlers.checkPageStatus({}, validSender, sendResponse);

    const response = getLastResponse(sendResponse);
    expectCheckPageStatusContract(response);
    expectSavedStatusResponse(response, {
      notionPageId: 'saved-page-123',
      notionUrl: 'https://notion.so/saved-page-123',
    });
  });

  test('SAVE_PAGE_FROM_RAIL validation failure keeps error envelope contract', async () => {
    const sendResponse = vi.fn();

    await context.handlers.SAVE_PAGE_FROM_RAIL({}, { id: 'mock-extension-id' }, sendResponse);

    const response = getLastResponse(sendResponse);
    const messageBus = loadMessageBusContract();
    expect(messageBus.actions.save.SAVE_PAGE_FROM_RAIL.response).toHaveProperty('success');
    expect(messageBus.actions.save.SAVE_PAGE_FROM_RAIL.response).toHaveProperty('error');
    expectStringErrorResponse(response);
  });

  test('openNotionPage success response matches navigation contract fields', async () => {
    expect.hasAssertions();
    const sendResponse = vi.fn();
    context.mockServices.storageService.getSavedPageData.mockResolvedValue(
      buildSavedPageData({
        notionPageId: 'open-page-123',
        notionUrl: 'https://notion.so/open-page-123',
      })
    );
    chrome.tabs.create.mockResolvedValue({ id: 99 });

    await context.handlers.openNotionPage(
      { url: 'https://example.com' },
      validSender,
      sendResponse
    );

    const response = getLastResponse(sendResponse);
    expectOpenNotionPageContract(response, OPEN_NOTION_PAGE_CONTRACT_FIELDS);
    expectOpenTabResponse(response, 99);
  });

  test('openNotionPage missing saved page keeps error envelope contract', async () => {
    const sendResponse = vi.fn();
    context.mockServices.tabService.resolveTabUrl.mockResolvedValue({
      stableUrl: 'https://example.com/stable',
      originalUrl: 'https://example.com/original',
      migrated: false,
    });
    context.mockServices.storageService.getSavedPageData
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);

    await context.handlers.openNotionPage(
      { url: 'https://example.com/stable' },
      validSender,
      sendResponse
    );

    const response = getLastResponse(sendResponse);
    expectOpenNotionPageContract(response, OPEN_NOTION_PAGE_ERROR_FIELDS);
    expectStringErrorResponse(response);
    expect(chrome.tabs.create).not.toHaveBeenCalled();
  });
});
