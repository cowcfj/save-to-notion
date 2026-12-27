import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vitestConfig from '../vitest.config.mjs';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const METRICS = ['lines', 'statements', 'functions', 'branches'];

export function assertPathInsideRoot(targetPath, rootDir = projectRoot) {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedTarget = path.resolve(resolvedRoot, targetPath);
  const rel = path.relative(resolvedRoot, resolvedTarget);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`Path escapes project root: ${targetPath}`);
  }
  // nosemgrep
  if (fs.existsSync(resolvedTarget)) {
    const canonicalRoot = fs.realpathSync.native(resolvedRoot);
    const canonicalTarget = fs.realpathSync.native(resolvedTarget);
    const canonicalRel = path.relative(canonicalRoot, canonicalTarget);
    if (canonicalRel.startsWith('..') || path.isAbsolute(canonicalRel)) {
      throw new Error(`Symlink escapes project root: ${targetPath}`);
    }
  }
  return resolvedTarget;
}

function collectCoverageJsonFiles(dirPath, results = []) {
  // nosemgrep
  if (!fs.existsSync(dirPath)) {
    return results;
  }

  // nosemgrep
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      collectCoverageJsonFiles(fullPath, results);
    } else if (entry.isFile() && entry.name === 'coverage-final.json') {
      results.push(fullPath);
    }
  }

  return results;
}

function readShardMaps(root, hosted) {
  // CLI only: keep literal reads relative to the validated input, including --input-dir.
  const cwd = process.cwd();
  try {
    process.chdir(root);
    if (hosted) {
      return [
        JSON.parse(fs.readFileSync('vitest-coverage-shard-0/coverage-final.json', 'utf8')),
        JSON.parse(fs.readFileSync('vitest-coverage-shard-1/coverage-final.json', 'utf8')),
      ];
    }
    return [
      JSON.parse(fs.readFileSync('shard-0/coverage-final.json', 'utf8')),
      JSON.parse(fs.readFileSync('shard-1/coverage-final.json', 'utf8')),
    ];
  } finally {
    process.chdir(cwd);
  }
}

function readShards(root) {
  const files = collectCoverageJsonFiles(root).sort();
  // download-artifact preserves the artifact name; local runs use shard-N.
  const layout = ['vitest-coverage-shard-', 'shard-'].find(prefix =>
    [0, 1].every(
      index => files[index] === path.join(root, `${prefix}${index}`, 'coverage-final.json')
    )
  );
  if (files.length !== 2 || !layout) {
    throw new Error('Expected exactly two coverage shards (0 and 1) in the same layout');
  }

  for (const file of files) assertPathInsideRoot(file, root);
  const maps = readShardMaps(root, layout === 'vitest-coverage-shard-');
  for (const [index, map] of maps.entries()) {
    const entries = Object.entries(map ?? {});
    if (
      !entries.length ||
      !entries.every(
        ([key, value]) =>
          value?.path === key &&
          value.statementMap &&
          value.s &&
          value.fnMap &&
          value.f &&
          value.branchMap &&
          value.b
      ) ||
      !entries.some(([, value]) => Object.keys(value.s).length > 0)
    ) {
      throw new Error(`Invalid or empty coverage shard: ${files[index]}`);
    }
  }
  return maps;
}

export function mergeCoverageMaps(maps) {
  const merged = Object.create(null);

  for (const map of maps) {
    if (!map || typeof map !== 'object') continue;
    for (const [fileKey, fileCov] of Object.entries(map)) {
      if (fileKey === '__proto__' || fileKey === 'constructor' || fileKey === 'prototype') {
        continue;
      }
      if (!Object.hasOwn(merged, fileKey)) {
        merged[fileKey] = structuredClone(fileCov);
        continue;
      }

      const target = merged[fileKey];
      for (const [stmtId, count] of Object.entries(fileCov.s || {})) {
        if (!Object.hasOwn(target.s, stmtId)) {
          target.s[stmtId] = count;
          if (fileCov.statementMap && Object.hasOwn(fileCov.statementMap, stmtId)) {
            target.statementMap[stmtId] = structuredClone(fileCov.statementMap[stmtId]);
          }
        } else {
          target.s[stmtId] += count;
        }
      }
      for (const [fnId, count] of Object.entries(fileCov.f || {})) {
        if (!Object.hasOwn(target.f, fnId)) {
          target.f[fnId] = count;
          if (fileCov.fnMap && Object.hasOwn(fileCov.fnMap, fnId)) {
            target.fnMap[fnId] = structuredClone(fileCov.fnMap[fnId]);
          }
        } else {
          target.f[fnId] += count;
        }
      }
      for (const [branchId, counts] of Object.entries(fileCov.b || {})) {
        if (!Object.hasOwn(target.b, branchId) || !Array.isArray(target.b[branchId])) {
          target.b[branchId] = [...counts];
          if (fileCov.branchMap && Object.hasOwn(fileCov.branchMap, branchId)) {
            target.branchMap[branchId] = structuredClone(fileCov.branchMap[branchId]);
          }
          continue;
        }
        target.b[branchId] = target.b[branchId].map((val, idx) => val + (counts[idx] || 0));
      }
    }
  }

  return Object.assign({}, merged);
}

function getLineHits(fileCov) {
  const lineHits = new Map();
  const stmtMap = fileCov.statementMap || {};
  const stmtCounts = fileCov.s || {};

  for (const [stmtId, loc] of Object.entries(stmtMap)) {
    const line = loc?.start?.line;
    if (!Number.isInteger(line) || line <= 0) {
      continue;
    }
    const count = Object.hasOwn(stmtCounts, stmtId) ? stmtCounts[stmtId] : 0;
    const prev = lineHits.get(line) ?? 0;
    lineHits.set(line, Math.max(prev, count));
  }

  return lineHits;
}

export function summarizeCoverage(mergedMap) {
  const totals = {
    statements: { total: 0, covered: 0 },
    branches: { total: 0, covered: 0 },
    functions: { total: 0, covered: 0 },
    lines: { total: 0, covered: 0 },
  };

  for (const fileCov of Object.values(mergedMap)) {
    for (const count of Object.values(fileCov.s || {})) {
      totals.statements.total += 1;
      if (count > 0) totals.statements.covered += 1;
    }
    for (const count of Object.values(fileCov.f || {})) {
      totals.functions.total += 1;
      if (count > 0) totals.functions.covered += 1;
    }
    for (const counts of Object.values(fileCov.b || {})) {
      for (const count of counts || []) {
        totals.branches.total += 1;
        if (count > 0) totals.branches.covered += 1;
      }
    }
    const lineHits = getLineHits(fileCov);
    for (const count of lineHits.values()) {
      totals.lines.total += 1;
      if (count > 0) totals.lines.covered += 1;
    }
  }

  const pct = ({ total, covered }) => (total === 0 ? 100 : (covered / total) * 100);
  return {
    statements: { ...totals.statements, pct: pct(totals.statements) },
    branches: { ...totals.branches, pct: pct(totals.branches) },
    functions: { ...totals.functions, pct: pct(totals.functions) },
    lines: { ...totals.lines, pct: pct(totals.lines) },
  };
}

function toPosixRelativePath(rawPath, rootDir = projectRoot) {
  return path.isAbsolute(rawPath)
    ? path.relative(rootDir, rawPath).split(path.sep).join('/')
    : rawPath.split(path.sep).join('/');
}

export function formatLcov(mergedMap, rootDir = projectRoot) {
  const records = [];
  const sortedKeys = Object.keys(mergedMap).sort((a, b) => a.localeCompare(b));

  for (const fileKey of sortedKeys) {
    const fileCov = mergedMap[fileKey];
    const relativePath = toPosixRelativePath(fileCov.path || fileKey, rootDir);
    const lines = ['TN:', `SF:${relativePath}`];

    const fnMap = fileCov.fnMap || {};
    const fnCounts = fileCov.f || {};
    const fnIds = Object.keys(fnMap);
    let fnHit = 0;
    for (const fnId of fnIds) {
      const fn = fnMap[fnId];
      const line = fn?.decl?.start?.line ?? fn?.loc?.start?.line ?? 1;
      const name = fn?.name || `(anonymous_${fnId})`;
      lines.push(`FN:${line},${name}`);
    }
    for (const fnId of fnIds) {
      const fn = fnMap[fnId];
      const name = fn?.name || `(anonymous_${fnId})`;
      const count = Object.hasOwn(fnCounts, fnId) ? fnCounts[fnId] : 0;
      if (count > 0) fnHit += 1;
      lines.push(`FNDA:${count},${name}`);
    }
    lines.push(`FNF:${fnIds.length}`, `FNH:${fnHit}`);

    const lineHits = getLineHits(fileCov);
    const sortedLines = [...lineHits.entries()].sort((a, b) => a[0] - b[0]);
    let linesHit = 0;
    for (const [line, count] of sortedLines) {
      if (count > 0) linesHit += 1;
      lines.push(`DA:${line},${count}`);
    }
    lines.push(`LF:${sortedLines.length}`, `LH:${linesHit}`);

    const branchMap = fileCov.branchMap || {};
    const branchCounts = fileCov.b || {};
    let brFound = 0;
    let brHit = 0;
    for (const [branchId, branch] of Object.entries(branchMap)) {
      const line = branch?.loc?.start?.line ?? branch?.line ?? 1;
      const counts = Object.hasOwn(branchCounts, branchId) ? branchCounts[branchId] : [];
      counts.forEach((count, idx) => {
        brFound += 1;
        if (count > 0) brHit += 1;
        lines.push(`BRDA:${line},${branchId},${idx},${count > 0 ? count : '-'}`);
      });
    }
    lines.push(`BRF:${brFound}`, `BRH:${brHit}`, 'end_of_record');
    records.push(lines.join('\n'));
  }

  return `${records.join('\n')}\n`;
}

function matchesGlob(relativePath, globPattern) {
  return path.posix.matchesGlob(relativePath, globPattern);
}

export function checkThresholds(summary, thresholds, mergedMap = null, rootDir = projectRoot) {
  const failures = [];
  if (!thresholds || typeof thresholds !== 'object') {
    return failures;
  }

  for (const metric of METRICS) {
    const required = thresholds[metric];
    if (typeof required !== 'number') continue;
    const actual = summary[metric].pct;
    if (actual < required) {
      failures.push(`global ${metric}: ${actual.toFixed(2)}% < ${required}%`);
    }
  }

  if (!mergedMap) {
    return failures;
  }

  for (const [key, rule] of Object.entries(thresholds)) {
    if (METRICS.includes(key) || !rule || typeof rule !== 'object') continue;
    const matchedEntries = Object.entries(mergedMap).filter(([fileKey, fileCov]) =>
      matchesGlob(toPosixRelativePath(fileCov.path || fileKey, rootDir), key)
    );
    if (matchedEntries.length === 0) {
      failures.push(`${key}: no matching files`);
      continue;
    }
    const subsetMap = Object.fromEntries(matchedEntries);
    const subsetSummary = summarizeCoverage(subsetMap);

    for (const metric of METRICS) {
      const required = rule[metric];
      if (typeof required !== 'number') continue;
      const actual = subsetSummary[metric].pct;
      if (actual < required) {
        failures.push(`${key} ${metric}: ${actual.toFixed(2)}% < ${required}%`);
      }
    }
  }

  return failures;
}

function parseArgs(argv) {
  const options = {
    inputDir: '.tmp/coverage-shards',
    outputDir: 'coverage/native-esm',
    skipThresholds: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--input-dir' && argv[i + 1]) {
      options.inputDir = argv[i + 1];
      i += 1;
    } else if (arg === '--output-dir' && argv[i + 1]) {
      options.outputDir = argv[i + 1];
      i += 1;
    } else if (arg === '--skip-thresholds') {
      options.skipThresholds = true;
    }
  }

  return options;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const inputRoot = assertPathInsideRoot(options.inputDir, projectRoot);
  const outputRoot = assertPathInsideRoot(options.outputDir, projectRoot);
  const maps = readShards(inputRoot);
  const merged = mergeCoverageMaps(maps);
  const summary = summarizeCoverage(merged);
  if (!options.skipThresholds) {
    const failures = checkThresholds(
      summary,
      vitestConfig.test.coverage.thresholds,
      merged,
      projectRoot
    );
    if (failures.length > 0) {
      throw new Error(`Coverage thresholds not met:\n- ${failures.join('\n- ')}`);
    }
  }
  const lcov = formatLcov(merged, projectRoot);

  // nosemgrep
  fs.mkdirSync(outputRoot, { recursive: true });
  // nosemgrep
  fs.writeFileSync(path.join(outputRoot, 'coverage-final.json'), JSON.stringify(merged), 'utf8');
  // nosemgrep
  fs.writeFileSync(path.join(outputRoot, 'lcov.info'), lcov, 'utf8');

  console.log(
    `Merged ${maps.length} coverage shard(s): ` +
      `Lines ${summary.lines.pct.toFixed(2)}%, ` +
      `Statements ${summary.statements.pct.toFixed(2)}%, ` +
      `Functions ${summary.functions.pct.toFixed(2)}%, ` +
      `Branches ${summary.branches.pct.toFixed(2)}%`
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
