/**
 * @vitest-environment jsdom
 */

import { vi } from 'vitest';
import loggerMockHelpers from '../../../helpers/loggerMock.cjs';

const { createLoggerMock } = loggerMockHelpers;

import {
  expectMessageBusResponseContract,
  getLastResponse,
} from './messageBusContractTestUtils.js';

const SEARCH_NOTION_CONTRACT_FIELDS = ['success', 'data', 'error'];
const REFRESH_OAUTH_TOKEN_CONTRACT_FIELDS = ['success', 'token', 'error'];
const SEARCH_NOTION_SUCCESS_FIELDS = ['success', 'data'];
const SEARCH_NOTION_ERROR_FIELDS = ['success', 'error'];
const REFRESH_OAUTH_TOKEN_FIELDS = ['success', 'token'];
const MANAGED_NOTION_SETUP_FIELDS = ['success', 'profileId', 'accountUserId', 'errorCode', 'error'];
const MANAGED_NOTION_DISCONNECT_FIELDS = ['success', 'errorCode', 'error'];

const mockNotionAuth = {
  refreshOAuthToken: vi.fn(),
  getActiveNotionToken: vi.fn(),
};

vi.doMock('../../../../scripts/utils/notionAuth.js', () => mockNotionAuth);

let createNotionHandlers;
let refreshOAuthToken;
let getActiveNotionToken;

beforeAll(async () => {
  ({ createNotionHandlers } =
    await import('../../../../scripts/background/handlers/notionHandlers.js'));
  ({ refreshOAuthToken, getActiveNotionToken } =
    await import('../../../../scripts/utils/notionAuth.js'));
});

function expectAuthResponseContract(actionName, declaredFields, response, actualFields) {
  expectMessageBusResponseContract({
    group: 'auth',
    actionName,
    declaredFields,
    response,
    actualFields,
  });
}

function expectSearchNotionContract(response, actualFields) {
  expectAuthResponseContract('searchNotion', SEARCH_NOTION_CONTRACT_FIELDS, response, actualFields);
}

function expectRefreshOAuthTokenContract(response) {
  expectAuthResponseContract(
    'refreshOAuthToken',
    REFRESH_OAUTH_TOKEN_CONTRACT_FIELDS,
    response,
    REFRESH_OAUTH_TOKEN_FIELDS
  );
}

function expectRefreshOAuthTokenResponse(response, { success, token }) {
  expect(response).toEqual({
    success,
    token,
  });
}

describe('notionHandlers message_bus.json response contracts', () => {
  let handlers;
  let mockNotionService;
  let mockNotionProxyClient;
  const refreshOAuthTokenCases = [
    {
      name: 'refreshOAuthToken success response matches contract fields',
      refreshResult: 'oauth_token_refreshed',
      expectedResponse: {
        success: true,
        token: 'oauth_token_refreshed',
      },
    },
    {
      name: 'refreshOAuthToken failure response keeps null token contract',
      refreshResult: null,
      expectedResponse: {
        success: false,
        token: null,
      },
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.chrome = {
      runtime: {
        id: 'mock-extension-id',
      },
    };
    globalThis.Logger = createLoggerMock();
    mockNotionService = {
      search: vi.fn(),
    };
    mockNotionProxyClient = {
      setupProfile: vi.fn(),
      disconnect: vi.fn(),
    };
    handlers = createNotionHandlers({
      notionService: mockNotionService,
      notionProxyClient: mockNotionProxyClient,
    });
  });

  afterEach(() => {
    delete globalThis.chrome;
    delete globalThis.Logger;
  });

  test('searchNotion success response matches contract fields', async () => {
    const sender = { id: 'mock-extension-id' };
    const sendResponse = vi.fn();
    const mockResult = { results: [] };
    mockNotionService.search.mockResolvedValue(mockResult);

    await handlers.searchNotion({ query: 'test', apiKey: 'secret' }, sender, sendResponse);

    const response = getLastResponse(sendResponse);
    expectSearchNotionContract(response, SEARCH_NOTION_SUCCESS_FIELDS);
    expect(response).toEqual({
      success: true,
      data: mockResult,
    });
  });

  test('searchNotion missing active token keeps error envelope contract', async () => {
    const sender = { id: 'mock-extension-id' };
    const sendResponse = vi.fn();
    getActiveNotionToken.mockResolvedValueOnce({ token: null, mode: null });

    await handlers.searchNotion(
      { searchParams: { filter: { property: 'object', value: 'database' } } },
      sender,
      sendResponse
    );

    const response = getLastResponse(sendResponse);
    expectSearchNotionContract(response, SEARCH_NOTION_ERROR_FIELDS);
    expect(response).toEqual(
      expect.objectContaining({
        success: false,
        error: expect.any(String),
      })
    );
    expect(mockNotionService.search).not.toHaveBeenCalled();
  });

  test('searchNotion invalid sender returns error envelope and does not call service', async () => {
    const sender = {
      id: 'other-extension-id',
    };
    const sendResponse = vi.fn();

    await handlers.searchNotion({ query: 'test', apiKey: 'hacker-key' }, sender, sendResponse);

    const response = getLastResponse(sendResponse);
    expectSearchNotionContract(response, SEARCH_NOTION_ERROR_FIELDS);
    expect(response).toEqual(
      expect.objectContaining({
        success: false,
        error: expect.any(String),
      })
    );
    expect(mockNotionService.search).not.toHaveBeenCalled();
  });

  test.each(refreshOAuthTokenCases)('$name', async ({ refreshResult, expectedResponse }) => {
    expect.hasAssertions();
    const sender = { id: 'mock-extension-id' };
    const sendResponse = vi.fn();
    refreshOAuthToken.mockResolvedValueOnce(refreshResult);

    await handlers.refreshOAuthToken({ action: 'refreshOAuthToken' }, sender, sendResponse);

    const response = getLastResponse(sendResponse);
    expectRefreshOAuthTokenContract(response);
    expectRefreshOAuthTokenResponse(response, expectedResponse);
  });

  test('managed_notion_setup success response matches contract fields', async () => {
    const sendResponse = vi.fn();
    mockNotionProxyClient.setupProfile.mockResolvedValue({
      profile_id: 'managed-profile-1',
      account_user_id: 'account-user-1',
    });

    await handlers.managed_notion_setup({}, { id: 'mock-extension-id' }, sendResponse);

    const response = getLastResponse(sendResponse);
    expectMessageBusResponseContract({
      group: 'auth',
      actionName: 'managed_notion_setup',
      declaredFields: MANAGED_NOTION_SETUP_FIELDS,
      actualFields: ['success', 'profileId', 'accountUserId'],
      response,
    });
    expect(response).toEqual({
      success: true,
      profileId: 'managed-profile-1',
      accountUserId: 'account-user-1',
    });
  });

  test.each([
    [{ profile_id: ' ' }, 'PROFILE_ID_INVALID'],
    [{ profile_id: 'x'.repeat(101) }, 'PROFILE_ID_INVALID'],
    [{ profile_id: 'managed-profile-1' }, 'PROFILE_OWNER_INVALID'],
    [new Error('registration failed'), 'MANAGED_NOTION_SETUP_FAILED'],
  ])('managed_notion_setup failure exposes errorCode %s', async (setupResult, errorCode) => {
    const sendResponse = vi.fn();
    if (setupResult instanceof Error) {
      mockNotionProxyClient.setupProfile.mockRejectedValue(setupResult);
    } else {
      mockNotionProxyClient.setupProfile.mockResolvedValue(setupResult);
    }

    await handlers.managed_notion_setup({}, { id: 'mock-extension-id' }, sendResponse);

    const response = getLastResponse(sendResponse);
    expectMessageBusResponseContract({
      group: 'auth',
      actionName: 'managed_notion_setup',
      declaredFields: MANAGED_NOTION_SETUP_FIELDS,
      actualFields: ['success', 'errorCode', 'error'],
      response,
    });
    expect(response).toMatchObject({ success: false, errorCode });
  });

  test('managed_notion_disconnect success and failure match contract fields', async () => {
    const sender = { id: 'mock-extension-id' };
    const sendResponse = vi.fn();
    mockNotionProxyClient.disconnect.mockResolvedValue(undefined);

    await handlers.managed_notion_disconnect(
      { profileId: 'managed-profile-1' },
      sender,
      sendResponse
    );

    let response = getLastResponse(sendResponse);
    expectMessageBusResponseContract({
      group: 'auth',
      actionName: 'managed_notion_disconnect',
      declaredFields: MANAGED_NOTION_DISCONNECT_FIELDS,
      actualFields: ['success'],
      response,
    });
    expect(response).toEqual({ success: true });

    const error = new Error('profile not found');
    error.code = 'PROFILE_NOT_FOUND';
    mockNotionProxyClient.disconnect.mockRejectedValueOnce(error);
    await handlers.managed_notion_disconnect({ profileId: 'stale-profile' }, sender, sendResponse);

    response = getLastResponse(sendResponse);
    expectMessageBusResponseContract({
      group: 'auth',
      actionName: 'managed_notion_disconnect',
      declaredFields: MANAGED_NOTION_DISCONNECT_FIELDS,
      actualFields: ['success', 'errorCode', 'error'],
      response,
    });
    expect(response).toMatchObject({ success: false, errorCode: 'PROFILE_NOT_FOUND' });
  });
});
