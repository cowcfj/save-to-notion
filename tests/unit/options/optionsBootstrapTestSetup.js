import { vi } from 'vitest';

export function createLoggerMock(overrides = {}) {
  return {
    debugEnabled: false,
    success: vi.fn(),
    start: vi.fn(),
    ready: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    log: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    getBuffer: vi.fn(() => []),
    addLogToBuffer: vi.fn(),
    ...overrides,
  };
}

export const mockBuildEnv = {
  ENABLE_OAUTH: true,
  ENABLE_ACCOUNT: true,
  OAUTH_SERVER_URL: 'https://worker.test',
  OAUTH_CLIENT_ID: '',
  EXTENSION_API_KEY: '',
};

export const mockLogger = createLoggerMock();
export const mockGetAccountProfile = vi.fn();
export const mockGetAccountAccessToken = vi.fn();
export const mockClearAccountSession = vi.fn(() => Promise.resolve());
export const mockBuildAccountAuthHeaders = vi.fn(() =>
  Promise.resolve({
    Authorization: 'Bearer token',
  })
);

export const mockUIManager = vi.fn();
export const mockAuthManager = vi.fn();
export const mockDataSourceManager = vi.fn();
export const mockStorageManager = vi.fn();
export const mockMigrationTool = vi.fn();

export const mockProfileManager = vi.fn(
  class {
    listProfiles = vi.fn().mockResolvedValue([{ id: 'default' }]);
    getDestinationEntitlement = vi
      .fn()
      .mockResolvedValue({ maxProfiles: 2, accountSignedIn: true, source: 'test' });
    ensureMigratedDefaultProfile = vi.fn().mockResolvedValue([{ id: 'default' }]);
    createProfile = vi.fn().mockResolvedValue({ id: 'profile-2' });
    getProfile = vi.fn().mockResolvedValue({
      id: 'default',
      name: 'Default',
      notionDataSourceId: 'source-1',
      notionDataSourceType: 'database',
    });
    updateProfile = vi.fn().mockResolvedValue({ id: 'default' });
    deleteProfile = vi.fn().mockResolvedValue([{ id: 'default' }]);
  }
);

export const mockProfileStoreModule = {
  LocalDestinationProfileRepository: vi.fn(),
  AccountGatedDestinationEntitlementProvider: vi.fn(),
  DESTINATION_PROFILE_ERRORS: {
    LIMIT_REACHED: '已達目的地數量上限',
  },
  DESTINATION_PROFILE_ERROR_CODES: {
    LIMIT_REACHED: 'DESTINATION_LIMIT_REACHED',
  },
};

const mockEnvModule = {
  BUILD_ENV: mockBuildEnv,
  default: {
    BUILD_ENV: mockBuildEnv,
  },
};

const mockLoggerModule = {
  __esModule: true,
  default: mockLogger,
};

const mockAccountSessionModule = {
  getAccountProfile: mockGetAccountProfile,
  getAccountAccessToken: mockGetAccountAccessToken,
  clearAccountSession: mockClearAccountSession,
  buildAccountAuthHeaders: mockBuildAccountAuthHeaders,
};

const mockProfileManagerModule = {
  ProfileManager: mockProfileManager,
};

vi.doMock('../../../scripts/config/env/index.js', () => mockEnvModule);
vi.doMock('../../../pages/options/UIManager.js', () => ({
  UIManager: mockUIManager,
}));
vi.doMock('../../../pages/options/AuthManager.js', () => ({
  AuthManager: mockAuthManager,
}));
vi.doMock('../../../pages/options/DataSourceManager.js', () => ({
  DataSourceManager: mockDataSourceManager,
}));
vi.doMock('../../../pages/options/StorageManager.js', () => ({
  StorageManager: mockStorageManager,
}));
vi.doMock('../../../pages/options/MigrationTool.js', () => ({
  MigrationTool: mockMigrationTool,
}));
vi.doMock('../../../scripts/utils/Logger.js', () => mockLoggerModule);
vi.doMock('../../../scripts/auth/accountSession.js', () => mockAccountSessionModule);
vi.doMock('../../../scripts/destinations/ProfileManager.js', () => mockProfileManagerModule);
vi.doMock('../../../scripts/destinations/ProfileStore.js', () => mockProfileStoreModule);

export function resetOptionsBootstrapMocks() {
  Object.assign(mockBuildEnv, {
    ENABLE_OAUTH: true,
    ENABLE_ACCOUNT: true,
    OAUTH_SERVER_URL: 'https://worker.test',
    OAUTH_CLIENT_ID: '',
    EXTENSION_API_KEY: '',
  });
  mockGetAccountProfile.mockReset();
  mockGetAccountAccessToken.mockReset();
  mockClearAccountSession.mockReset();
  mockClearAccountSession.mockResolvedValue();
  mockBuildAccountAuthHeaders.mockReset();
  mockBuildAccountAuthHeaders.mockResolvedValue({
    Authorization: 'Bearer token',
  });
  mockUIManager.mockReset();
  mockUIManager.mockImplementation(
    class {
      init = vi.fn();
      showStatus = vi.fn();
    }
  );
  mockAuthManager.mockReset();
  mockAuthManager.mockImplementation(
    class {
      init = vi.fn();
      checkAuthStatus = vi.fn();
    }
  );
  mockDataSourceManager.mockReset();
  mockDataSourceManager.mockImplementation(
    class {
      init = vi.fn();
      loadDataSources = vi.fn();
    }
  );
  mockStorageManager.mockReset();
  mockStorageManager.mockImplementation(
    class {
      init = vi.fn();
      updateStorageUsage = vi.fn();
    }
  );
  mockMigrationTool.mockReset();
  mockMigrationTool.mockImplementation(
    class {
      init = vi.fn();
    }
  );
  mockProfileManager.mockClear();
}

resetOptionsBootstrapMocks();
