import { jest } from '@jest/globals';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const harnessDirectory = path.dirname(fileURLToPath(import.meta.url));
const backgroundEntrypointPath = fileURLToPath(
  new URL('../../../scripts/background.js', import.meta.url)
);
const backgroundLifecycleTestSurfacePath = fileURLToPath(
  new URL('../../../scripts/background/backgroundLifecycleTestSurface.js', import.meta.url)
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

async function importSyntheticLinkedModule(absolutePath, context) {
  const moduleNamespace = await import(toHarnessImportSpecifier(absolutePath));
  const syntheticModule = createSyntheticModule(
    moduleNamespace,
    `${pathToFileURL(absolutePath).href}?synthetic-native-esm`,
    context
  );
  return { moduleNamespace, syntheticModule };
}

async function importLinkedModule(specifier, referencingModule) {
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
      referencingModule.context
    );
    backgroundLifecycleTestSurfaceModule = moduleNamespace;
    return syntheticModule;
  }

  return (await importSyntheticLinkedModule(absolutePath, referencingModule.context))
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

async function importBackgroundEntrypoint() {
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

  await backgroundModule.link(importLinkedModule);
  await backgroundModule.evaluate();

  return backgroundModule.namespace;
}

function makeDefaultChrome() {
  return {
    runtime: {
      onInstalled: { addListener: jest.fn(), removeListener: jest.fn() },
      onMessage: { addListener: jest.fn(), removeListener: jest.fn() },
      onStartup: { addListener: jest.fn(), removeListener: jest.fn() },
      getManifest: jest.fn(() => ({ version: '2.8.1' })),
      getURL: jest.fn(path => `chrome-extension://ext-id/${path}`),
      lastError: null,
    },
    alarms: {
      get: jest.fn(),
      create: jest.fn(),
      clear: jest.fn(),
      onAlarm: { addListener: jest.fn(), removeListener: jest.fn() },
    },
    tabs: {
      onUpdated: { addListener: jest.fn(), removeListener: jest.fn() },
      onRemoved: { addListener: jest.fn(), removeListener: jest.fn() },
      onActivated: { addListener: jest.fn(), removeListener: jest.fn() },
      create: jest.fn(async () => ({ id: 1 })),
      sendMessage: jest.fn(),
      get: jest.fn(),
      query: jest.fn(),
    },
    windows: {
      create: jest.fn(),
    },
    storage: {
      local: {
        get: jest.fn(),
        set: jest.fn(),
        remove: jest.fn(),
      },
      sync: {
        get: jest.fn(),
        set: jest.fn(),
      },
    },
    action: {
      setBadgeText: jest.fn(),
      setBadgeBackgroundColor: jest.fn(),
    },
    scripting: {
      executeScript: jest.fn(),
    },
  };
}

function makeLoggerMock() {
  return {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    log: jest.fn(),
    success: jest.fn(),
    ready: jest.fn(),
    start: jest.fn(),
  };
}

function setupBackgroundEntrypointGlobals({
  chrome = makeDefaultChrome(),
  logger = makeLoggerMock(),
} = {}) {
  globalThis.module = { exports: {} };
  globalThis.chrome = chrome;
  globalThis.Logger = logger;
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
  jest.clearAllMocks();
  jest.resetModules();
}

export {
  assertTrustedBackgroundEntrypointPath,
  assertTrustedBackgroundLifecycleTestSurfacePath,
  cleanup,
  clearListenerRegistries,
  importBackgroundEntrypoint,
  makeDefaultChrome,
  makeLoggerMock,
  setupBackgroundEntrypointGlobals,
  unwrapTestExports,
};
