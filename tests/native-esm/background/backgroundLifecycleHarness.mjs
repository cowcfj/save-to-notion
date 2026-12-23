import { vi } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const harnessDirectory = path.dirname(fileURLToPath(import.meta.url));
const backgroundEntrypointPath = path.resolve(harnessDirectory, '../../../scripts/background.js');
const backgroundLifecycleTestSurfacePath = path.resolve(
  harnessDirectory,
  '../../../scripts/background/backgroundLifecycleTestSurface.js'
);
const trustedBackgroundEntrypointPath = path.resolve(
  harnessDirectory,
  '../../../scripts/background.js'
);
const trustedBackgroundLifecycleTestSurfacePath = path.resolve(
  harnessDirectory,
  '../../../scripts/background/backgroundLifecycleTestSurface.js'
);
let backgroundLifecycleTestSurfaceModule = null;

function toHarnessImportSpecifier(absolutePath) {
  const relativePath = path.relative(harnessDirectory, absolutePath).replaceAll(path.sep, '/');
  return relativePath.startsWith('.') ? relativePath : `./${relativePath}`;
}

function createSyntheticModule(moduleNamespace, identifier, context) {
  const exportNames = Object.getOwnPropertyNames(moduleNamespace);
  return new vm.SyntheticModule(
    exportNames,
    function evaluateSyntheticModule() {
      for (const exportName of exportNames) {
        this.setExport(exportName, moduleNamespace[exportName]);
      }
    },
    { context, identifier }
  );
}

async function importSyntheticLinkedModule(absolutePath, context, moduleMocks) {
  if (moduleMocks.has(absolutePath)) {
    const moduleNamespace = moduleMocks.get(absolutePath);
    return {
      moduleNamespace,
      syntheticModule: createSyntheticModule(
        moduleNamespace,
        `${pathToFileURL(absolutePath).href}?synthetic-native-esm`,
        context
      ),
    };
  }

  const specifier = toHarnessImportSpecifier(absolutePath);
  const moduleNamespace = await import(specifier);
  const syntheticModule = createSyntheticModule(
    moduleNamespace,
    `${pathToFileURL(absolutePath).href}?synthetic-native-esm`,
    context
  );
  return { moduleNamespace, syntheticModule };
}

async function importLinkedModule(specifier, referencingModule, moduleMocks) {
  if (!specifier.startsWith('.')) {
    const moduleNamespace = await import(specifier);
    return createSyntheticModule(
      moduleNamespace,
      `${specifier}?synthetic-native-esm`,
      referencingModule.context
    );
  }

  const referencingPath = fileURLToPath(referencingModule.identifier);
  const absolutePath = path.resolve(path.dirname(referencingPath), specifier);
  if (absolutePath === backgroundLifecycleTestSurfacePath) {
    await assertTrustedBackgroundLifecycleTestSurfacePath(absolutePath);
    const { moduleNamespace, syntheticModule } = await importSyntheticLinkedModule(
      absolutePath,
      referencingModule.context,
      moduleMocks
    );
    backgroundLifecycleTestSurfaceModule = moduleNamespace;
    return syntheticModule;
  }

  return (await importSyntheticLinkedModule(absolutePath, referencingModule.context, moduleMocks))
    .syntheticModule;
}

async function resolveTrustedRealPath(candidatePath, trustedPath, errorMessage) {
  const [candidateRealPath, trustedRealPath] = await Promise.all([
    fs.realpath(candidatePath),
    fs.realpath(trustedPath),
  ]);

  if (candidateRealPath !== trustedRealPath) {
    throw new TypeError(errorMessage(candidatePath));
  }

  return candidateRealPath;
}

async function resolveTrustedBackgroundEntrypointPath(candidatePath) {
  return resolveTrustedRealPath(
    candidatePath,
    trustedBackgroundEntrypointPath,
    path => `Refusing to evaluate untrusted background entrypoint: ${path}`
  );
}

async function resolveTrustedBackgroundLifecycleTestSurfacePath(candidatePath) {
  return resolveTrustedRealPath(
    candidatePath,
    trustedBackgroundLifecycleTestSurfacePath,
    path => `Refusing to evaluate untrusted background lifecycle test surface: ${path}`
  );
}

async function assertTrustedBackgroundEntrypointPath(candidatePath) {
  await resolveTrustedBackgroundEntrypointPath(candidatePath);
}

async function assertTrustedBackgroundLifecycleTestSurfacePath(candidatePath) {
  await resolveTrustedBackgroundLifecycleTestSurfacePath(candidatePath);
}

async function readTrustedBackgroundEntrypointSource() {
  const trustedPath = await resolveTrustedBackgroundEntrypointPath(backgroundEntrypointPath);
  return {
    identifier: pathToFileURL(trustedPath).href,
    source: await fs.readFile(trustedPath, 'utf8'),
  };
}

async function importBackgroundEntrypoint({ moduleMocks = new Map() } = {}) {
  if (typeof vm.SourceTextModule !== 'function' || typeof vm.SyntheticModule !== 'function') {
    throw new TypeError('Native ESM background import requires VM Modules support.');
  }

  const { identifier, source } = await readTrustedBackgroundEntrypointSource();
  const accessor = Object.getOwnPropertyDescriptor(
    globalThis,
    Symbol.for('notion-chrome.backgroundVmContext')
  )?.value;
  const context = typeof accessor === 'function' ? accessor() : null;
  if (context === null || typeof context !== 'object' || !vm.isContext(context)) {
    throw new TypeError(
      'Background lifecycle harness requires an active BackgroundVmEnvironment context.'
    );
  }
  // Test-only VM execution of realpath-verified repo-local background.js for native ESM lifecycle parity.
  // prettier-ignore
  const backgroundModule = new vm.SourceTextModule(source, { context, identifier }); // NOSONAR - S1523: test-only realpath-verified repo-local background.js.

  await backgroundModule.link((specifier, referencingModule) =>
    importLinkedModule(specifier, referencingModule, moduleMocks)
  );
  await backgroundModule.evaluate();

  return backgroundModule.namespace;
}

function makeDefaultChrome() {
  return {
    runtime: {
      onInstalled: { addListener: vi.fn(), removeListener: vi.fn() },
      onMessage: { addListener: vi.fn(), removeListener: vi.fn() },
      onStartup: { addListener: vi.fn(), removeListener: vi.fn() },
      getManifest: vi.fn(() => ({ version: '2.8.1' })),
      getURL: vi.fn(path => `chrome-extension://ext-id/${path}`),
      lastError: null,
    },
    alarms: {
      get: vi.fn(),
      create: vi.fn(),
      clear: vi.fn(),
      onAlarm: { addListener: vi.fn(), removeListener: vi.fn() },
    },
    tabs: {
      onUpdated: { addListener: vi.fn(), removeListener: vi.fn() },
      onRemoved: { addListener: vi.fn(), removeListener: vi.fn() },
      onActivated: { addListener: vi.fn(), removeListener: vi.fn() },
      create: vi.fn(async () => ({ id: 1 })),
      sendMessage: vi.fn(),
      get: vi.fn(),
      query: vi.fn(),
    },
    windows: {
      create: vi.fn(),
    },
    storage: {
      local: {
        get: vi.fn(),
        set: vi.fn(),
        remove: vi.fn(),
      },
      sync: {
        get: vi.fn(),
        set: vi.fn(),
      },
    },
    action: {
      setBadgeText: vi.fn(),
      setBadgeBackgroundColor: vi.fn(),
    },
    scripting: {
      executeScript: vi.fn(),
    },
  };
}

function makeLoggerMock() {
  return {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    log: vi.fn(),
    success: vi.fn(),
    ready: vi.fn(),
    start: vi.fn(),
  };
}

function createMockConstructor(factory = () => ({})) {
  return vi.fn(
    class {
      constructor(...args) {
        return factory(...args);
      }
    }
  );
}

function registerBackgroundEntrypointMocks(options = {}, mockApi = vi) {
  const logger = options.logger ?? makeLoggerMock();
  const defaultService = () => ({ setupListeners: vi.fn() });

  mockApi.doMock('../../../scripts/utils/Logger.js', () => ({
    default: logger,
    ...logger,
  }));
  mockApi.doMock('../../../scripts/utils/urlUtils.js', () => ({
    normalizeUrl: vi.fn(url => url),
    computeStableUrl: vi.fn(url => url),
  }));
  mockApi.doMock('../../../scripts/utils/notionAuth.js', () => ({
    getActiveNotionToken:
      options.getActiveNotionToken ?? vi.fn(async () => ({ token: 'test-oauth-token' })),
  }));
  mockApi.doMock('../../../scripts/config/shared/core.js', () => ({
    TAB_SERVICE: { LOADING_TIMEOUT_MS: 1000 },
  }));

  mockApi.doMock('../../../scripts/background/services/StorageService.js', () => ({
    StorageService: createMockConstructor(options.createStorageService ?? defaultService),
  }));
  mockApi.doMock('../../../scripts/background/services/NotionService.js', () => ({
    NotionService: createMockConstructor(options.createNotionService ?? defaultService),
  }));
  mockApi.doMock('../../../scripts/background/services/InjectionService.js', () => ({
    InjectionService: createMockConstructor(options.createInjectionService ?? defaultService),
    isRestrictedInjectionUrl: (...args) =>
      (options.getIsRestrictedInjectionUrl?.() ?? (() => false))(...args),
    isRecoverableInjectionError: (...args) =>
      (options.getIsRecoverableInjectionError?.() ?? (() => false))(...args),
  }));
  mockApi.doMock('../../../scripts/background/services/PageContentService.js', () => ({
    PageContentService: createMockConstructor(options.createPageContentService ?? defaultService),
  }));
  mockApi.doMock('../../../scripts/background/services/TabService.js', () => ({
    TabService: createMockConstructor(options.createTabService ?? defaultService),
  }));
  mockApi.doMock('../../../scripts/background/services/MigrationService.js', () => ({
    MigrationService: createMockConstructor(options.createMigrationService ?? defaultService),
  }));
  mockApi.doMock('../../../scripts/background/services/StorageMigrationScanner.js', () => ({
    StorageMigrationScanner: createMockConstructor(
      options.createStorageMigrationScanner ?? defaultService
    ),
  }));
  mockApi.doMock('../../../scripts/background/handlers/MessageHandler.js', () => ({
    MessageHandler: createMockConstructor(
      options.createMessageHandler ??
        (() => ({
          registerAll: vi.fn(),
          setupListener: vi.fn(),
        }))
    ),
  }));

  mockApi.doMock('../../../scripts/background/handlers/saveHandlers.js', () => ({
    createSaveHandlers: vi.fn(() => ({})),
  }));
  mockApi.doMock('../../../scripts/background/handlers/highlightHandlers.js', () => ({
    createHighlightHandlers: vi.fn(() => ({})),
  }));
  mockApi.doMock('../../../scripts/background/handlers/migrationHandlers.js', () => ({
    createMigrationHandlers: vi.fn(() => ({})),
  }));
  mockApi.doMock('../../../scripts/background/handlers/logHandlers.js', () => ({
    createLogHandlers: vi.fn(() => ({})),
  }));
  mockApi.doMock('../../../scripts/background/handlers/notionHandlers.js', () => ({
    createNotionHandlers: vi.fn(() => ({})),
  }));
  mockApi.doMock('../../../scripts/background/handlers/sidepanelHandlers.js', () => ({
    createSidepanelHandlers: vi.fn(() => ({})),
  }));
  if (options.mockDriveSyncHandlers !== false) {
    mockApi.doMock('../../../scripts/background/handlers/driveSyncHandlers.js', () => ({
      createDriveSyncHandlers: vi.fn(() => ({})),
    }));
  }

  mockApi.doMock('../../../scripts/background/handlers/accountAuthHandler.js', () => ({
    createAccountAuthHandler: (...args) =>
      (options.createAccountAuthHandler ?? defaultService)(...args),
  }));
  mockApi.doMock('../../../scripts/background/handlers/driveAutoSync.js', () => ({
    runAutoUpload: (...args) => (options.getRunAutoUpload?.() ?? (async () => undefined))(...args),
    recoverPendingAutoSync: (...args) =>
      (options.getRecoverPendingAutoSync?.() ?? (async () => false))(...args),
  }));
  mockApi.doMock('../../../scripts/background/handlers/driveAlarmScheduler.js', () => ({
    DRIVE_AUTO_SYNC_ALARM: 'drive-auto-sync',
    FREQUENCY_PERIOD_MINUTES: { daily: 1440, weekly: 10_080, monthly: 43_200 },
    setupDriveAlarm: (...args) =>
      (options.getSetupDriveAlarm?.() ?? (async () => undefined))(...args),
  }));
  mockApi.doMock('../../../scripts/auth/driveClient.js', () => ({
    DRIVE_SYNC_FREQUENCIES: ['off', 'daily', 'weekly', 'monthly'],
    DRIVE_SYNC_STORAGE_KEYS: { FREQUENCY: 'frequency' },
    markDriveDirty: (...args) =>
      (options.getMarkDriveDirty?.() ?? (async () => undefined))(...args),
  }));
  mockApi.doMock('../../../scripts/destinations/ProfileStore.js', () => ({
    AccountGatedDestinationEntitlementProvider: createMockConstructor(),
    LocalDestinationProfileRepository: createMockConstructor(),
  }));
  mockApi.doMock('../../../scripts/destinations/ProfileResolver.js', () => ({
    ProfileResolver: createMockConstructor(() => ({
      resolve: vi.fn(async () => ({ id: 'default' })),
    })),
  }));
}

function setupBackgroundEntrypointGlobals({
  chrome = makeDefaultChrome(),
  logger = makeLoggerMock(),
} = {}) {
  const module = { exports: {} };
  globalThis.module = module;
  globalThis.chrome = chrome;
  globalThis.Logger = logger;

  const accessor = Object.getOwnPropertyDescriptor(
    globalThis,
    Symbol.for('notion-chrome.backgroundVmContext')
  )?.value;
  const context = typeof accessor === 'function' ? accessor() : null;
  if (context && typeof context === 'object' && vm.isContext(context)) {
    context.module = module;
    context.chrome = chrome;
    context.Logger = logger;
  }

  return { chrome, logger };
}

function unwrapTestExports(moduleNamespace) {
  const testSurface = backgroundLifecycleTestSurfaceModule?.getBackgroundLifecycleTestSurface?.();
  if (testSurface) {
    return testSurface;
  }

  if (moduleNamespace?.default !== undefined) {
    return moduleNamespace.default;
  }

  if (moduleNamespace && Object.keys(moduleNamespace).length > 0) {
    return moduleNamespace;
  }

  return moduleNamespace;
}

const CHROME_MOCK_CLEAR_PATHS = [
  ['runtime', 'onInstalled', 'removeListener'],
  ['runtime', 'onMessage', 'removeListener'],
  ['runtime', 'onStartup', 'removeListener'],
  ['alarms', 'onAlarm', 'removeListener'],
  ['tabs', 'onUpdated', 'removeListener'],
  ['tabs', 'onRemoved', 'removeListener'],
  ['tabs', 'onActivated', 'removeListener'],
  ['storage', 'local', 'get'],
  ['storage', 'local', 'set'],
  ['storage', 'local', 'remove'],
  ['storage', 'sync', 'get'],
  ['storage', 'sync', 'set'],
];

function readPath(source, pathParts) {
  return pathParts.reduce((value, key) => value?.[key], source);
}

function clearMockByPath(source, pathParts) {
  readPath(source, pathParts)?.mockClear?.();
}

function clearListenerRegistries(chromeLike) {
  for (const pathParts of CHROME_MOCK_CLEAR_PATHS) {
    clearMockByPath(chromeLike, pathParts);
  }
}

function cleanup(chromeLike = globalThis.chrome) {
  clearListenerRegistries(chromeLike);
  vi.clearAllMocks();
  vi.resetModules();
}

export {
  assertTrustedBackgroundEntrypointPath,
  assertTrustedBackgroundLifecycleTestSurfacePath,
  cleanup,
  clearListenerRegistries,
  createMockConstructor,
  importBackgroundEntrypoint,
  makeDefaultChrome,
  makeLoggerMock,
  registerBackgroundEntrypointMocks,
  setupBackgroundEntrypointGlobals,
  unwrapTestExports,
};
