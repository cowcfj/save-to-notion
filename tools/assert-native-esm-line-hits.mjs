import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const allowedCoverageRoot = path.join(projectRoot, 'coverage', 'native-esm');
const allowedManifestRoot = path.join(projectRoot, 'tests', 'native-esm');
const allowedSourcePrefixes = [
  'pages/onboarding/',
  'pages/options/',
  'pages/popup/',
  'pages/sidepanel/',
  'scripts/auth/',
  'scripts/background/handlers/',
  'scripts/background/services/',
  'scripts/content/converters/',
  'scripts/content/extractors/',
  'scripts/content/runtimeMessageHandlers.js',
  'scripts/content/sanitizers/',
  'scripts/config/',
  'scripts/destinations/',
  'scripts/background/utils/',
  'scripts/highlighter/',
  'scripts/utils/LogBufferPersistence.js',
  'scripts/utils/pageComplexityDetector.js',
  'scripts/utils/image/',
  'scripts/sync/',
  'scripts/performance/',
  'scripts/legacy/',
];
const summaryFlagOptionNames = new Map([
  ['--summary-json', 'summaryJsonPath'],
  ['--summary-md', 'summaryMarkdownPath'],
]);

function readFlagValue(argv, index, flagName, errors) {
  const nextArg = argv[index + 1];
  if (!nextArg || nextArg.startsWith('--')) {
    errors.push(`${flagName} 缺少輸出路徑`);
    return { nextIndex: index, value: undefined };
  }

  return { nextIndex: index + 1, value: nextArg };
}

function parseCliArgs(argv) {
  const positional = [];
  const options = {
    summaryJsonPath: undefined,
    summaryMarkdownPath: undefined,
  };
  const errors = [];

  let index = 0;
  while (index < argv.length) {
    const arg = argv[index];
    const optionName = summaryFlagOptionNames.get(arg);
    if (optionName) {
      const result = readFlagValue(argv, index, arg, errors);
      options[optionName] = result.value;
      index = result.nextIndex + 1;
      continue;
    }

    positional.push(arg);
    index += 1;
  }

  if (errors.length > 0) {
    throw new Error(errors.join('\n') || 'CLI 參數無效');
  }

  return {
    coveragePath: positional[0] || 'coverage/native-esm/coverage-final.json',
    manifestPath: positional[1] || 'tests/native-esm/coverage-line-hits.json',
    ...options,
  };
}

function isDescendantPath(relativePath) {
  if (relativePath.startsWith('..')) {
    return false;
  }

  return !path.isAbsolute(relativePath);
}

function assertPathInsideDirectory(filePath, directoryPath, message) {
  const relativePath = path.relative(directoryPath, filePath);
  if (relativePath === '') {
    return;
  }

  if (isDescendantPath(relativePath)) {
    return;
  }

  throw new Error(message);
}

function readJsonFromCanonicalAllowedFile(filePath, directoryPath, message) {
  const absolutePath = path.resolve(projectRoot, filePath);
  const relativePath = path.relative(directoryPath, absolutePath);
  const isOutsideDirectory =
    relativePath !== '' && (relativePath.startsWith('..') || path.isAbsolute(relativePath));
  if (isOutsideDirectory) {
    throw new Error(message);
  }

  const canonicalPath = fs.realpathSync.native(absolutePath);
  const canonicalDirectoryPath = fs.realpathSync.native(directoryPath);
  const canonicalRelativePath = path.relative(canonicalDirectoryPath, canonicalPath);
  const isOutsideCanonicalDirectory =
    canonicalRelativePath !== '' &&
    (canonicalRelativePath.startsWith('..') || path.isAbsolute(canonicalRelativePath));
  if (isOutsideCanonicalDirectory) {
    throw new Error(message);
  }

  return JSON.parse(fs.readFileSync(canonicalPath, 'utf8'));
}

function normalizeToPosixPath(filePath) {
  return filePath.split(path.sep).join('/');
}

function resolveCoverageKeyPath(filePath) {
  return path.isAbsolute(filePath) ? path.resolve(filePath) : path.resolve(projectRoot, filePath);
}

function assertFormalCoveragePath(filePath) {
  const normalizedPath = normalizeToPosixPath(filePath);
  if (normalizedPath.includes('/.tmp/coverage-spike/')) {
    throw new Error(`coverage entry 不可來自 .tmp/coverage-spike: ${filePath}`);
  }

  assertPathInsideDirectory(
    resolveCoverageKeyPath(filePath),
    projectRoot,
    `coverage entry 必須位於 repo root 底下: ${filePath}`
  );
}

function assertAllowedSourceSuffix(fileSuffix) {
  if (allowedSourcePrefixes.some(prefix => fileSuffix.startsWith(prefix))) {
    return;
  }

  throw new Error(`manifest fileSuffix 不在 native ESM diagnostic allowlist: ${fileSuffix}`);
}

function assertRequirementFileSuffix(requirement) {
  if (!requirement || typeof requirement.fileSuffix !== 'string') {
    throw new Error('manifest entry 必須包含 fileSuffix 字串');
  }

  assertAllowedSourceSuffix(requirement.fileSuffix);
  return requirement.fileSuffix;
}

function hasRequiredLineList(lines) {
  return Array.isArray(lines) && lines.length > 0;
}

function isInvalidLineNumber(line) {
  return !Number.isInteger(line) || line <= 0;
}

function assertRequirementLines(fileSuffix, lines) {
  if (!hasRequiredLineList(lines)) {
    throw new Error(`${fileSuffix} 必須包含至少一個 line number`);
  }

  const invalidLine = lines.find(isInvalidLineNumber);
  if (invalidLine !== undefined) {
    throw new Error(`${fileSuffix} 包含無效 line number: ${invalidLine}`);
  }
}

function assertValidRequirement(requirement) {
  const fileSuffix = assertRequirementFileSuffix(requirement);
  assertRequirementLines(fileSuffix, requirement.lines);
}

function assertUniqueRequirements(requirements) {
  if (!Array.isArray(requirements)) {
    throw new TypeError('manifest 必須是陣列');
  }

  const seen = new Set();
  for (const requirement of requirements) {
    const fileSuffix = requirement?.fileSuffix;
    if (typeof fileSuffix !== 'string') {
      continue;
    }
    if (seen.has(fileSuffix)) {
      throw new Error(`manifest fileSuffix 不可重複: ${fileSuffix}`);
    }
    seen.add(fileSuffix);
  }
}

function normalizeCoverageLookupPath(filePath) {
  return normalizeToPosixPath(resolveCoverageKeyPath(filePath));
}

function findFileCoverage(coverage, fileSuffix) {
  const normalizedFilePath = normalizeCoverageLookupPath(fileSuffix.split('/').join(path.sep));
  const entry = Object.entries(coverage).find(
    ([filePath]) => normalizeCoverageLookupPath(filePath) === normalizedFilePath
  );
  if (!entry) {
    throw new Error(`找不到 ${fileSuffix} 的覆蓋率資料`);
  }
  assertFormalCoveragePath(entry[0]);
  return entry[1];
}

function addLocationLineRange(lineSet, location) {
  const startLine = location?.start?.line;
  const endLine = location?.end?.line ?? startLine;
  if (!Number.isInteger(startLine) || !Number.isInteger(endLine) || endLine < startLine) {
    return;
  }
  for (let line = startLine; line <= endLine; line += 1) {
    lineSet.add(line);
  }
}

function collectUncoveredDefaultArgLines(fileCoverage) {
  const uncoveredLines = new Set();
  for (const [id, branch] of Object.entries(fileCoverage.branchMap || {})) {
    if (branch?.type !== 'default-arg') {
      continue;
    }
    const counts = Array.isArray(fileCoverage.b?.[id]) ? fileCoverage.b[id] : [];
    const locations = Array.isArray(branch.locations) ? branch.locations : [];
    if (locations.length > 0) {
      for (const [index, location] of locations.entries()) {
        if ((counts[index] || 0) <= 0) {
          addLocationLineRange(uncoveredLines, location);
        }
      }
      continue;
    }
    if (Math.max(0, ...counts) <= 0) {
      addLocationLineRange(uncoveredLines, branch.loc || { start: { line: branch.line } });
    }
  }
  return uncoveredLines;
}

function resolveFnDeclarationLineRange(fnMeta) {
  const startLine = fnMeta?.decl?.start?.line;
  const declEndLine = fnMeta?.decl?.end?.line;
  if (!Number.isInteger(startLine)) {
    return null;
  }

  const locStartLine = fnMeta?.loc?.start?.line;
  if (
    !Number.isInteger(locStartLine) ||
    !Number.isInteger(declEndLine) ||
    declEndLine < startLine
  ) {
    return { startLine, declEndLine: startLine, endLine: startLine };
  }

  if (locStartLine > declEndLine) {
    return { startLine, declEndLine, endLine: locStartLine - 1 };
  }

  const locStartColumn = fnMeta.loc.start.column;
  const declEndColumn = fnMeta.decl.end.column;
  if (
    locStartLine === declEndLine &&
    Number.isInteger(locStartColumn) &&
    Number.isInteger(declEndColumn) &&
    locStartColumn > declEndColumn
  ) {
    return { startLine, declEndLine, endLine: declEndLine };
  }

  return { startLine, declEndLine: startLine, endLine: startLine };
}

function getLineHits(fileCoverage) {
  const hits = new Map();
  for (const [id, location] of Object.entries(fileCoverage.statementMap || {})) {
    const count = fileCoverage.s?.[id] || 0;
    for (let line = location.start.line; line <= location.end.line; line += 1) {
      hits.set(line, Math.max(hits.get(line) || 0, count));
    }
  }

  const uncoveredDefaultArgLines = collectUncoveredDefaultArgLines(fileCoverage);
  for (const [id, fnMeta] of Object.entries(fileCoverage.fnMap || {})) {
    const count = fileCoverage.f?.[id] || 0;
    if (count <= 0) {
      continue;
    }
    const range = resolveFnDeclarationLineRange(fnMeta);
    if (!range) {
      continue;
    }
    for (let line = range.startLine; line <= range.endLine; line += 1) {
      if (hits.has(line) || (line > range.declEndLine && uncoveredDefaultArgLines.has(line))) {
        continue;
      }
      hits.set(line, count);
    }
  }
  return hits;
}

function normalizeReportPath(filePath) {
  return normalizeToPosixPath(path.relative(projectRoot, path.resolve(projectRoot, filePath)));
}

function createThresholdParityGate(thresholdSourceOwnershipCheck) {
  if (thresholdSourceOwnershipCheck?.status === 'pass') {
    return {
      id: 'threshold-parity',
      label: '門檻對齊',
      status: 'pass',
      blocking: false,
      evidence: thresholdSourceOwnershipCheck.evidence,
    };
  }

  return {
    id: 'threshold-parity',
    label: '門檻對齊',
    status: thresholdSourceOwnershipCheck?.status === 'fail' ? 'fail' : 'not_evaluated',
    blocking: false,
    evidence:
      thresholdSourceOwnershipCheck?.evidence ||
      '缺少明確的 coverageThreshold 來源所有權檢查，行命中診斷不判定門檻對齊。',
  };
}

function createGateRecords({ failedLines, checkedLineCount, thresholdSourceOwnershipCheck }) {
  return [
    {
      id: 'source-line-correctness',
      label: '來源行命中正確性',
      status: failedLines === 0 ? 'pass' : 'fail',
      blocking: true,
      evidence:
        failedLines === 0
          ? `${checkedLineCount} 個必要行命中斷言已通過。`
          : `${failedLines} 個必要行命中斷言失敗。`,
    },
    {
      id: 'diagnostic-integrity',
      label: '診斷完整性',
      status: 'pass',
      blocking: true,
      evidence: '覆蓋率 entries 與 manifest targets 都維持在允許的正式 source paths 內。',
    },
    {
      id: 'official-scope-parity',
      label: '正式範圍對齊',
      status: 'not_evaluated',
      blocking: false,
      evidence: '診斷 target list 刻意比 jest.config.js collectCoverageFrom 更窄。',
    },
    {
      id: 'codecov-upload-isolation',
      label: 'Codecov 上傳隔離',
      status: 'pass',
      blocking: false,
      evidence: 'coverage-gate.yml 在本次演練中會上傳 coverage/native-esm/lcov.info 到 Codecov。',
    },
    createThresholdParityGate(thresholdSourceOwnershipCheck),
  ];
}

function buildSummary({
  coveragePath,
  manifestPath,
  fileResults,
  checkedLineCount,
  failedLines,
  thresholdSourceOwnershipCheck,
}) {
  return {
    schemaVersion: 1,
    diagnosticOnly: true,
    coveragePath: normalizeReportPath(coveragePath),
    manifestPath: normalizeReportPath(manifestPath),
    totals: {
      files: fileResults.length,
      requiredLines: checkedLineCount,
      passedLines: checkedLineCount - failedLines,
      failedLines,
    },
    files: fileResults,
    gates: createGateRecords({ failedLines, checkedLineCount, thresholdSourceOwnershipCheck }),
  };
}

function formatGateStatus(status) {
  return (
    {
      pass: '通過',
      fail: '失敗',
      not_evaluated: '未評估',
    }[status] || status
  );
}

function formatGateName(gate) {
  return gate.label || ['`', gate.id, '`'].join('');
}

function escapeMarkdownTableCell(value) {
  return String(value)
    .replace(/\r?\n/g, ' ')
    .replaceAll('|', String.raw`\|`);
}

function renderMarkdownSummary(summary) {
  const failedFiles = summary.files.filter(file => file.failedLines.length > 0);
  const gateRows = summary.gates
    .map(
      gate =>
        `| ${formatGateName(gate)} | ${formatGateStatus(gate.status)} | ${gate.blocking ? '是' : '否'} | ${gate.evidence} |`
    )
    .join('\n');
  const fileRows = summary.files
    .map(
      file =>
        `| \`${file.fileSuffix}\` | ${file.requiredLines.length} | ${file.passedLines.length} | ${file.failedLines.length} | ${escapeMarkdownTableCell(file.rationale || '')} |`
    )
    .join('\n');
  const failureSection =
    failedFiles.length === 0
      ? '沒有失敗的必要行命中。'
      : failedFiles
          .map(file => `- \`${file.fileSuffix}\`: ${file.failedLines.join(', ')}`)
          .join('\n');

  return `# Native ESM 診斷摘要

> 僅供診斷。在本次單一上傳演練中，Codecov 已切換使用 \`coverage/native-esm/lcov.info\`。

## 總計

- 檔案數：${summary.totals.files}
- 必要行命中斷言：${summary.totals.requiredLines}
- 已通過行命中斷言：${summary.totals.passedLines}
- 失敗行命中斷言：${summary.totals.failedLines}

## Gates

| Gate | 狀態 | 阻擋 | 證據 |
| --- | --- | --- | --- |
${gateRows}

## 檔案

| 檔案 | 必要 | 通過 | 失敗 | 理由 |
| --- | ---: | ---: | ---: | --- |
${fileRows}

## 失敗明細

${failureSection}
`;
}

function assertSummaryPath(filePath) {
  if (!filePath) {
    throw new Error('summary output path 不可為空');
  }
  assertPathInsideDirectory(
    path.resolve(projectRoot, filePath),
    allowedCoverageRoot,
    'summary output path 必須位於 coverage/native-esm 底下'
  );
}

function writeSummaryFile(filePath, content) {
  assertSummaryPath(filePath);
  const absolutePath = path.resolve(projectRoot, filePath);
  fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
  fs.writeFileSync(absolutePath, content, 'utf8');
}

function runDiagnostic({ coveragePath, manifestPath }) {
  const coverage = readJsonFromCanonicalAllowedFile(
    coveragePath,
    allowedCoverageRoot,
    '覆蓋率檔案路徑必須位於 coverage/native-esm 底下'
  );
  const requiredHits = readJsonFromCanonicalAllowedFile(
    manifestPath,
    allowedManifestRoot,
    'manifest 路徑必須位於 tests/native-esm 底下'
  );

  assertUniqueRequirements(requiredHits);

  const failures = [];
  const fileResults = [];
  let checkedLineCount = 0;
  let failedLineCount = 0;

  for (const filePath of Object.keys(coverage)) {
    assertFormalCoveragePath(filePath);
  }

  for (const requirement of requiredHits) {
    assertValidRequirement(requirement);
    const passedLines = [];
    const failedLines = [];

    let lineHits;
    try {
      lineHits = getLineHits(findFileCoverage(coverage, requirement.fileSuffix));
    } catch (error) {
      failures.push(error.message);
      checkedLineCount += requirement.lines.length;
      failedLineCount += requirement.lines.length;
      fileResults.push({
        fileSuffix: requirement.fileSuffix,
        rationale: requirement.rationale || '',
        requiredLines: requirement.lines,
        passedLines,
        failedLines: requirement.lines,
      });
      continue;
    }

    for (const line of requirement.lines) {
      checkedLineCount += 1;
      const count = lineHits.get(line) || 0;
      if (count <= 0) {
        failedLines.push(line);
        failures.push(`${requirement.fileSuffix}:${line} 預期命中次數 > 0，實際為 ${count}`);
        failedLineCount += 1;
      } else {
        passedLines.push(line);
      }
    }

    fileResults.push({
      fileSuffix: requirement.fileSuffix,
      rationale: requirement.rationale || '',
      requiredLines: requirement.lines,
      passedLines,
      failedLines,
    });
  }

  return {
    failures,
    checkedLineCount,
    summary: buildSummary({
      coveragePath,
      manifestPath,
      fileResults,
      checkedLineCount,
      failedLines: failedLineCount,
    }),
  };
}

function main() {
  const cliOptions = parseCliArgs(process.argv.slice(2));
  const { failures, checkedLineCount, summary } = runDiagnostic(cliOptions);

  if (cliOptions.summaryJsonPath) {
    writeSummaryFile(cliOptions.summaryJsonPath, `${JSON.stringify(summary, null, 2)}\n`);
  }
  if (cliOptions.summaryMarkdownPath) {
    writeSummaryFile(cliOptions.summaryMarkdownPath, renderMarkdownSummary(summary));
  }

  if (failures.length > 0) {
    console.error(failures.join('\n'));
    process.exit(1);
  }

  console.log(`Native ESM 行命中檢查通過：${summary.totals.files} 個檔案, ${checkedLineCount} 行`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
