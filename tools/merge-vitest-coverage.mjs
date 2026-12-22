import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vitestConfig from '../vitest.config.mjs';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function collectCoverageJsonFiles(dirPath, results = []) {
  if (!fs.existsSync(dirPath)) {
    return results;
  }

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

export function mergeCoverageMaps(maps) {
  const merged = {};

  for (const map of maps) {
    for (const [fileKey, fileCov] of Object.entries(map || {})) {
      if (!merged[fileKey]) {
        merged[fileKey] = structuredClone(fileCov);
        continue;
      }

      const target = merged[fileKey];
      for (const [stmtId, count] of Object.entries(fileCov.s || {})) {
        target.s[stmtId] = (target.s[stmtId] || 0) + count;
      }
      for (const [fnId, count] of Object.entries(fileCov.f || {})) {
        target.f[fnId] = (target.f[fnId] || 0) + count;
      }
      for (const [branchId, counts] of Object.entries(fileCov.b || {})) {
        if (!Array.isArray(target.b[branchId])) {
          target.b[branchId] = [...counts];
          continue;
        }
        target.b[branchId] = target.b[branchId].map((val, idx) => val + (counts[idx] || 0));
      }
    }
  }

  return merged;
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
    const count = stmtCounts[stmtId] || 0;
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

export function formatLcov(mergedMap, rootDir = projectRoot) {
  const records = [];
  const sortedKeys = Object.keys(mergedMap).sort((a, b) => a.localeCompare(b));

  for (const fileKey of sortedKeys) {
    const fileCov = mergedMap[fileKey];
    const rawPath = fileCov.path || fileKey;
    const relativePath = path.isAbsolute(rawPath)
      ? path.relative(rootDir, rawPath).split(path.sep).join('/')
      : rawPath.split(path.sep).join('/');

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
      const count = fnCounts[fnId] || 0;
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
      const counts = branchCounts[branchId] || [];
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

export function checkThresholds(summary, thresholds) {
  const failures = [];
  for (const metric of ['lines', 'statements', 'functions', 'branches']) {
    const required = thresholds?.[metric];
    if (typeof required !== 'number') continue;
    const actual = summary[metric].pct;
    if (actual < required) {
      failures.push(`${metric}: ${actual.toFixed(2)}% < ${required}%`);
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
  const inputRoot = path.resolve(projectRoot, options.inputDir);
  const outputRoot = path.resolve(projectRoot, options.outputDir);
  const files = collectCoverageJsonFiles(inputRoot);

  if (files.length === 0) {
    throw new Error(`No coverage-final.json files found under ${options.inputDir}`);
  }

  const maps = files.map(filePath => JSON.parse(fs.readFileSync(filePath, 'utf8')));
  const merged = mergeCoverageMaps(maps);
  const summary = summarizeCoverage(merged);
  const lcov = formatLcov(merged, projectRoot);

  fs.mkdirSync(outputRoot, { recursive: true });
  fs.writeFileSync(path.join(outputRoot, 'coverage-final.json'), JSON.stringify(merged), 'utf8');
  fs.writeFileSync(path.join(outputRoot, 'lcov.info'), lcov, 'utf8');

  console.log(
    `Merged ${files.length} coverage shard(s): ` +
      `Lines ${summary.lines.pct.toFixed(2)}%, ` +
      `Statements ${summary.statements.pct.toFixed(2)}%, ` +
      `Functions ${summary.functions.pct.toFixed(2)}%, ` +
      `Branches ${summary.branches.pct.toFixed(2)}%`
  );

  if (!options.skipThresholds) {
    const thresholds = vitestConfig?.test?.coverage?.thresholds || {};
    const failures = checkThresholds(summary, thresholds);
    if (failures.length > 0) {
      throw new Error(`Coverage thresholds not met:\n- ${failures.join('\n- ')}`);
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
