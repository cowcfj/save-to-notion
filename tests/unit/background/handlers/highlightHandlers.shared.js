import { vi } from 'vitest';
import loggerMockHelpers from '../../../helpers/loggerMock.cjs';

export const { createLoggerMock } = loggerMockHelpers;

export function setupHighlightHandlersMocks({ includeIsValidUrl = false } = {}) {
  const mockInjectionService = {
    isRestrictedInjectionUrl: vi.fn(),
  };

  const mockSecurityUtils = {
    validateContentScriptRequest: vi.fn(),
    validateInternalRequest: vi.fn(),
    ...(includeIsValidUrl
      ? { isValidUrl: vi.fn(url => typeof url === 'string' && url.startsWith('https://')) }
      : {}),
  };

  const mockApiErrorSanitizer = {
    sanitizeApiError: vi.fn(),
  };

  const mockErrorHandler = {
    ErrorHandler: {
      formatUserMessage: vi.fn(),
    },
  };

  const mockUrlUtils = {
    normalizeUrl: vi.fn(url => url),
    computeStableUrl: vi.fn(url => url),
    resolveStorageUrl: vi.fn(url => url),
  };

  const mockNotionAuth = {
    getActiveNotionToken: vi.fn(),
    ensureNotionApiKey: vi.fn(),
  };

  const mockLogSanitizer = {
    sanitizeUrlForLogging: vi.fn(url => url),
  };

  vi.doMock(
    '../../../../scripts/background/services/InjectionService.js',
    () => mockInjectionService
  );
  vi.doMock('../../../../scripts/utils/securityUtils.js', () => mockSecurityUtils);
  vi.doMock('../../../../scripts/utils/ApiErrorSanitizer.js', () => mockApiErrorSanitizer);
  vi.doMock('../../../../scripts/utils/ErrorHandler.js', () => mockErrorHandler);
  vi.doMock('../../../../scripts/utils/urlUtils.js', () => mockUrlUtils);
  vi.doMock('../../../../scripts/utils/notionAuth.js', () => mockNotionAuth);
  vi.doMock('../../../../scripts/utils/LogSanitizer.js', () => mockLogSanitizer);

  return {
    mockInjectionService,
    mockSecurityUtils,
    mockApiErrorSanitizer,
    mockErrorHandler,
    mockUrlUtils,
    mockNotionAuth,
    mockLogSanitizer,
  };
}
