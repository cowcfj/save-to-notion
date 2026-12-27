import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const BUDGETS = Object.freeze({
  bundle: [
    {
      key: 'content_bundle',
      label: 'content.bundle.js',
      type: 'file',
      relPath: 'dist/content.bundle.js',
      // 2026-12-21 Yahoo bodyBlocks structured extraction moved the content
      // baseline to ~300.9KB. Keep ~2.1KB headroom while delta gate still
      // guards single-PR growth.
      hardLimit: 303_000,
      deltaLimit: 30_000,
    },
    {
      key: 'background_bundle',
      label: 'background.js',
      type: 'file',
      relPath: 'dist/scripts/background.js',
      // 基準隨 refactor / feature 自然成長：2026-04-25 設 230400 時 background 為
      // 191KB，至 2026-07-09 background handler complexity hardening 後約
      // 246.8KB；2026-12-23 Drive write coordination 後為 252.1KB；2026-12-25
      // managed Notion pilot production path 後為 258.1KB。
      // hard cap 保留小幅餘量；delta gate 仍守住單次膨脹。
      hardLimit: 259_000,
      deltaLimit: 8_192,
    },
    {
      key: 'migration_bundle',
      label: 'migration-executor.js',
      type: 'file',
      relPath: 'dist/migration-executor.js',
      hardLimit: 32_768,
      deltaLimit: 4_096,
    },
    {
      key: 'preloader_bundle',
      label: 'preloader.js',
      type: 'file',
      relPath: 'dist/preloader.js',
      hardLimit: 8_192,
      deltaLimit: 2_048,
    },
  ],
  package: [
    {
      key: 'release_zip',
      label: 'release zip',
      type: 'zip',
      hardLimit: 1_800_000,
      deltaLimit: 32_768,
    },
    {
      key: 'unpacked_package',
      label: 'unpacked package',
      type: 'dir',
      hardLimit: 7_340_032,
      deltaLimit: 131_072,
    },
  ],
});

// 每個旗標對應一個賦值處理器；需要絕對路徑的旗標在此包一層 path.resolve。
const ARG_HANDLERS = Object.freeze({
  '--mode': (options, value) => {
    options.mode = value;
  },
  '--scope': (options, value) => {
    options.scope = value;
  },
  '--root': (options, value) => {
    options.root = path.resolve(value);
  },
  '--base-root': (options, value) => {
    options.baseRoot = path.resolve(value);
  },
  '--unpacked-dir': (options, value) => {
    options.unpackedDir = path.resolve(value);
  },
  '--base-unpacked-dir': (options, value) => {
    options.baseUnpackedDir = path.resolve(value);
  },
  '--report-file': (options, value) => {
    options.reportFile = path.resolve(value);
  },
});

function assertValidOptions(options) {
  if (!['hard', 'delta'].includes(options.mode)) {
    throw new Error(`不支援的 mode：${options.mode}`);
  }
  if (!['bundle', 'package', 'all'].includes(options.scope)) {
    throw new Error(`不支援的 scope：${options.scope}`);
  }
  if (options.mode === 'delta' && !options.baseRoot) {
    throw new Error('delta 模式必須提供 --base-root');
  }
}

function parseArgs(argv) {
  const options = {
    mode: 'hard',
    scope: 'all',
    root: process.cwd(),
    unpackedDir: '',
    reportFile: '',
    baseRoot: '',
    baseUnpackedDir: '',
  };

  for (const arg of argv) {
    const [rawKey, ...rawValueParts] = arg.split('=');
    const handler = ARG_HANDLERS[rawKey];
    if (!handler) {
      throw new Error(`未知參數：${arg}`);
    }
    handler(options, rawValueParts.join('='));
  }

  assertValidOptions(options);
  return options;
}

function getScopes(scope) {
  if (scope === 'all') {
    return ['bundle', 'package'];
  }
  return [scope];
}

function getLatestZipPath(rootDir) {
  const releasesDir = path.join(rootDir, 'releases');
  if (!fs.existsSync(releasesDir)) {
    return null;
  }

  const zipFiles = fs
    .readdirSync(releasesDir)
    .filter(name => name.endsWith('.zip'))
    .map(name => {
      const absolutePath = path.join(releasesDir, name);
      return {
        absolutePath,
        mtimeMs: fs.statSync(absolutePath).mtimeMs,
      };
    })
    .sort((left, right) => right.mtimeMs - left.mtimeMs);

  return zipFiles[0]?.absolutePath ?? null;
}

function getDirectorySizeBytes(dirPath) {
  let total = 0;

  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const absolutePath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      total += getDirectorySizeBytes(absolutePath);
    } else {
      total += fs.statSync(absolutePath).size;
    }
  }

  return total;
}

// Use fixed system executables instead of resolving `unzip` through PATH.
const SYSTEM_UNZIP_CANDIDATES = Object.freeze(['/usr/bin/unzip', '/bin/unzip']);
function resolveSystemUnzipPath() {
  const unzipPath = SYSTEM_UNZIP_CANDIDATES.find(candidate => fs.existsSync(candidate));
  if (!unzipPath) {
    throw new Error(`找不到固定系統 unzip executable：${SYSTEM_UNZIP_CANDIDATES.join(', ')}`);
  }
  return unzipPath;
}

const SYSTEM_UNZIP_PATH = resolveSystemUnzipPath();
const SAFE_PATH = '/usr/bin:/bin:/usr/sbin:/sbin';

function extractZipToTemp(zipPath) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'size-gate-unpacked-'));
  execFileSync(SYSTEM_UNZIP_PATH, ['-q', zipPath, '-d', tempDir], {
    env: { ...process.env, PATH: SAFE_PATH },
  });
  return tempDir;
}

const MEASURE_HANDLERS = Object.freeze({
  file: (rootDir, target) => {
    const absolutePath = path.join(rootDir, target.relPath);
    if (!fs.existsSync(absolutePath)) {
      return { found: false };
    }
    return { found: true, value: fs.statSync(absolutePath).size };
  },
  zip: rootDir => {
    const zipPath = getLatestZipPath(rootDir);
    if (!zipPath) {
      return { found: false };
    }
    return { found: true, value: fs.statSync(zipPath).size, metadata: { zipPath } };
  },
  dir: (rootDir, _target, unpackedDirOverride) => {
    if (unpackedDirOverride) {
      if (!fs.existsSync(unpackedDirOverride)) {
        return { found: false };
      }
      return { found: true, value: getDirectorySizeBytes(unpackedDirOverride) };
    }

    const zipPath = getLatestZipPath(rootDir);
    if (!zipPath) {
      return { found: false };
    }

    const tempDir = extractZipToTemp(zipPath);
    try {
      return {
        found: true,
        value: getDirectorySizeBytes(tempDir),
        metadata: { extractedFrom: zipPath },
      };
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  },
});

function measureTarget(rootDir, target, unpackedDirOverride = '') {
  const handler = MEASURE_HANDLERS[target.type];
  if (!handler) {
    throw new Error(`未知 target type：${target.type}`);
  }
  return handler(rootDir, target, unpackedDirOverride);
}

function createCheckResult(target, currentMeasurement, baseMeasurement, mode) {
  if (!currentMeasurement.found) {
    return {
      key: target.key,
      label: target.label,
      status: 'failed',
      message: `${target.label} 不存在`,
      hardLimit: target.hardLimit,
      deltaLimit: target.deltaLimit,
    };
  }

  const result = {
    key: target.key,
    label: target.label,
    status: 'pass',
    current: currentMeasurement.value,
    hardLimit: target.hardLimit,
    deltaLimit: target.deltaLimit,
  };

  if (currentMeasurement.metadata) {
    result.currentMeta = currentMeasurement.metadata;
  }

  if (currentMeasurement.value > target.hardLimit) {
    result.status = 'failed';
    result.message = `${target.label} 超過硬性上限`;
    return result;
  }

  if (mode !== 'delta') {
    return result;
  }

  if (!baseMeasurement?.found) {
    result.status = 'skipped';
    result.message = `${target.label} 缺少 base 產物，略過 delta 檢查`;
    return result;
  }

  result.base = baseMeasurement.value;
  result.delta = currentMeasurement.value - baseMeasurement.value;
  if (baseMeasurement.metadata) {
    result.baseMeta = baseMeasurement.metadata;
  }

  if (result.delta > target.deltaLimit) {
    result.status = 'failed';
    result.message = `${target.label} 超出差異限制`;
  }

  return result;
}

function formatCheckLine(check) {
  const parts = [`[${check.status.toUpperCase()}]`, check.label];
  if (typeof check.current === 'number') {
    parts.push(`current=${check.current}`);
  }
  if (typeof check.base === 'number') {
    parts.push(`base=${check.base}`, `delta=${check.delta}`);
  }
  if (check.message) {
    parts.push(check.message);
  }
  return parts.join(' ');
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const checks = [];

  for (const scope of getScopes(options.scope)) {
    for (const target of BUDGETS[scope]) {
      const currentMeasurement = measureTarget(options.root, target, options.unpackedDir);
      const baseMeasurement =
        options.mode === 'delta'
          ? measureTarget(options.baseRoot, target, options.baseUnpackedDir)
          : null;
      checks.push(createCheckResult(target, currentMeasurement, baseMeasurement, options.mode));
    }
  }

  const report = {
    mode: options.mode,
    scope: options.scope,
    root: options.root,
    baseRoot: options.baseRoot || null,
    failed: checks.some(check => check.status === 'failed'),
    checks,
  };

  if (options.reportFile) {
    fs.mkdirSync(path.dirname(options.reportFile), { recursive: true });
    fs.writeFileSync(options.reportFile, JSON.stringify(report, null, 2));
  }

  for (const check of checks) {
    console.log(formatCheckLine(check));
  }

  if (report.failed) {
    process.exitCode = 1;
  }
}

try {
  main();
} catch (error) {
  console.error(`❌ size gate failed: ${error.message}`);
  process.exit(1);
}
