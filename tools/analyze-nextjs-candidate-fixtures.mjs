import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

globalThis.chrome ??= {};
const dom = new JSDOM('<!doctype html><title>fixture</title>');
globalThis.DOMParser ??= dom.window.DOMParser;

let productionModulesPromise;
const getProductionModules = () => {
  productionModulesPromise ??= Promise.all([
    import('../scripts/config/shared/content.js'),
    import('../scripts/content/extractors/NextJsDataResolver.js'),
    import('../scripts/content/extractors/NextJsExtractor.js'),
  ]).then(([config, resolver, extractor]) => ({
    NEXTJS_CONFIG: config.NEXTJS_CONFIG,
    Resolver: resolver,
    NextJsExtractor: extractor.NextJsExtractor,
  }));
  return productionModulesPromise;
};

export const ANALYSIS_SCHEMA_VERSION = 'complex-site-analysis/v1';
export const CLASSIFICATIONS = [
  'same-article-summary-full',
  'same-article-equivalent',
  'different-content',
  'metadata-only',
  'unresolved',
  'blocked',
];

function assertObject(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label} 必須是 JSON object`);
  }
}

function resolveFixtureRoot(fixtureRoot) {
  if (typeof fixtureRoot !== 'string' || !fixtureRoot)
    throw new Error('必須提供 approved fixture root');
  const absoluteRoot = path.resolve(fixtureRoot);
  if (!fs.statSync(absoluteRoot).isDirectory())
    throw new Error(`fixture root 必須是目錄：${absoluteRoot}`);
  return fs.realpathSync.native(absoluteRoot);
}

function isContainedPath(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

export function resolveFixtureFile(fixturePath, fixtureRoot) {
  const root = resolveFixtureRoot(fixtureRoot);
  if (typeof fixturePath !== 'string' || !fixturePath.toLowerCase().endsWith('.json')) {
    throw new Error(`fixture file 必須是 JSON：${fixturePath}`);
  }
  const absolutePath = path.resolve(fixturePath);
  if (!isContainedPath(path.resolve(fixtureRoot), absolutePath))
    throw new Error(`fixture file 必須留在 fixture root 內：${absolutePath}`);
  const linkStat = fs.lstatSync(absolutePath);
  if (linkStat.isSymbolicLink()) throw new Error(`fixture file 不得是 symlink：${absolutePath}`);
  if (!linkStat.isFile()) throw new Error(`fixture file 必須是 regular JSON file：${absolutePath}`);
  const realPath = fs.realpathSync.native(absolutePath);
  if (!isContainedPath(root, realPath))
    throw new Error(`fixture file symlink escape：${absolutePath}`);
  return realPath;
}

export function loadFixture(fixturePath, fixtureRoot) {
  const absolutePath = resolveFixtureFile(fixturePath, fixtureRoot);
  const fixture = JSON.parse(fs.readFileSync(absolutePath, 'utf8'));
  assertObject(fixture, absolutePath);
  assertObject(fixture._meta, `${absolutePath}._meta`);
  assertObject(fixture.capture, `${absolutePath}.capture`);
  if (fixture.payload !== null && fixture.payload !== undefined)
    assertObject(fixture.payload, `${absolutePath}.payload`);
  return fixture;
}

function validateClassification(classification) {
  if (!CLASSIFICATIONS.includes(classification))
    throw new Error(`未知 candidate classification：${classification}`);
}

function getTargets(payload) {
  if (!payload) return [];
  return Array.isArray(payload.appRouterFragments)
    ? [...payload.appRouterFragments, payload]
    : [payload];
}

function getCandidateEvidence(fixture, targetIndex, articlePath) {
  const evidence = fixture._meta.candidateEvidence?.[`${targetIndex}:${articlePath}`] ?? {};
  const classification = evidence.classification || 'unresolved';
  validateClassification(classification);
  return { classification, reason: evidence.reason || null };
}

function getRawShape(value) {
  if (value === null || value === undefined) return 'missing';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'string') return 'string';
  if (typeof value !== 'object') return typeof value;
  return Object.keys(value).sort().slice(0, 20);
}

const RAW_TEXT_KEYS = new Set([
  'body',
  'markup',
  'content',
  'description',
  'excerpt',
  'summary',
  'text',
  'htmlTokens',
  'storyAtoms',
  'blocks',
  'teaser',
  'items',
  'caption',
]);
const RAW_METADATA_KEYS = new Set([
  'title',
  'canonical',
  'canonicalUrl',
  'url',
  'author',
  'byline',
  'date',
  'publishedAt',
  'updatedAt',
  'id',
  'articleId',
  'links',
  'related',
  'recommendations',
]);

function collectRawText(value, key = '', seen = new Set(), plainText = false) {
  const decodedText = plainText || key === 'summary' || key === 'htmlTokens' || key === 'text';
  if (typeof value === 'string') {
    if (!RAW_TEXT_KEYS.has(key)) return '';
    return decodedText ? value : stripMarkup(value);
  }
  if (!value || typeof value !== 'object' || seen.has(value)) return '';
  seen.add(value);
  if (Array.isArray(value)) {
    const text = value.map(item => collectRawText(item, key, seen, decodedText)).join('');
    seen.delete(value);
    return text;
  }
  const text = Object.entries(value)
    .filter(([childKey]) => !RAW_METADATA_KEYS.has(childKey))
    .map(([childKey, childValue]) => collectRawText(childValue, childKey, seen, decodedText))
    .join('');
  seen.delete(value);
  return text;
}

function stripMarkup(value) {
  if (!value) return '';
  const document = new DOMParser().parseFromString(value, 'text/html');
  document.querySelectorAll('script, style').forEach(element => element.remove());
  return document.body.textContent || '';
}

function getRawTextLength(value) {
  return (typeof value === 'string' ? stripMarkup(value) : collectRawText(value)).length;
}

function collectConvertedText(value, seen = new Set()) {
  if (!value || typeof value !== 'object' || seen.has(value)) return '';
  seen.add(value);
  const text = Object.entries(value)
    .map(([key, childValue]) => {
      if ((key === 'rich_text' || key === 'caption') && Array.isArray(childValue)) {
        return childValue.map(item => item.text?.content ?? item.plain_text ?? '').join('');
      }
      return collectConvertedText(childValue, seen);
    })
    .join('');
  seen.delete(value);
  return text;
}

function isUsableByCurrentRule(value) {
  if (!value) return false;
  return [
    Array.isArray(value.blocks),
    Array.isArray(value.content?.model?.blocks),
    typeof value.content === 'string',
    typeof value.body === 'string',
    typeof value.markup === 'string',
    Array.isArray(value.storyAtoms),
  ].some(Boolean);
}

function convertCandidate(value, NextJsExtractor) {
  if (!value || typeof value !== 'object')
    return { convertedBlockCount: 0, convertedTextLength: 0 };
  const blocks = NextJsExtractor._processArticleContent(value);
  return {
    convertedBlockCount: blocks.length,
    convertedTextLength: collectConvertedText(blocks).length,
  };
}

function createCandidateRow(value, location, fixture, { NextJsExtractor, NEXTJS_CONFIG }) {
  const { targetIndex, articlePath, candidateSource = 'known-path' } = location;
  const converted = convertCandidate(value, NextJsExtractor);
  const evidence =
    candidateSource === 'known-path'
      ? getCandidateEvidence(fixture, targetIndex, articlePath)
      : { classification: 'unresolved', reason: 'production resolver heuristic result' };
  return {
    targetIndex,
    articlePath,
    candidateSource,
    rawShape: getRawShape(value),
    title: value?.title || null,
    canonicalIdentity: evidence.reason,
    rawTextLength: getRawTextLength(value),
    convertedBlockCount: converted.convertedBlockCount,
    convertedTextLength: converted.convertedTextLength,
    usableByCurrentRule: isUsableByCurrentRule(value),
    completeHypothesis: converted.convertedBlockCount >= NEXTJS_CONFIG.MIN_VALID_BLOCKS,
    classification: evidence.classification,
  };
}

function findCandidateEntries(fixture, modules) {
  const { NEXTJS_CONFIG, Resolver } = modules;
  const entries = [];
  getTargets(fixture.payload).forEach((target, targetIndex) => {
    if (!target || typeof target !== 'object') return;
    NEXTJS_CONFIG.ARTICLE_PATHS.forEach(articlePath => {
      const value = Resolver.getValueByPath(target, articlePath);
      if (value !== undefined && value !== null) {
        entries.push({
          value,
          row: createCandidateRow(value, { targetIndex, articlePath }, fixture, modules),
        });
      }
    });
  });
  return entries;
}

async function collectAnalysis(fixture, fixturePath) {
  const sourceStatus = fixture._meta.sourceStatus || 'NO_STATE_FOUND';
  const wafStatus = fixture.capture.wafStatus || 'clear';
  const base = {
    schemaVersion: ANALYSIS_SCHEMA_VERSION,
    wafStatus,
    fixturePath,
    url: fixture.capture.url || null,
    finalUrl: fixture.capture.finalUrl || null,
    title: fixture.capture.title || null,
    framework: fixture._meta.framework || 'unknown',
    sourceKind: fixture._meta.sourceKind || 'unknown',
    evidenceClass: fixture._meta.evidenceClass || 'unknown',
    payloadSource: fixture._meta.payloadSources || [],
    identityEvidence: fixture._meta.identityEvidence || null,
  };
  if (sourceStatus === 'BLOCKED' || wafStatus === 'blocked')
    return {
      ...base,
      wafStatus: 'blocked',
      status: 'BLOCKED',
      candidateCount: 0,
      candidates: [],
      earlyStopResult: null,
      completeTraversalResult: null,
    };
  if (sourceStatus === 'NO_STATE_FOUND' || !fixture.payload)
    return {
      ...base,
      status: 'NO_STATE_FOUND',
      candidateCount: 0,
      candidates: [],
      earlyStopResult: null,
      completeTraversalResult: null,
    };

  const modules = await getProductionModules();
  const entries = findCandidateEntries(fixture, modules);
  const early = modules.Resolver.findArticleData(fixture.payload, { earlyStop: true });
  const complete = modules.Resolver.findArticleData(fixture.payload, { earlyStop: false });
  for (const result of [early, complete]) {
    if (result && !entries.some(entry => entry.value === result)) {
      entries.push({
        value: result,
        row: createCandidateRow(
          result,
          { targetIndex: null, articlePath: '<heuristic>', candidateSource: 'heuristic' },
          fixture,
          modules
        ),
      });
    }
  }
  const candidates = entries.map(entry => entry.row);
  const findResult = result => entries.find(entry => entry.value === result)?.row ?? null;
  return {
    ...base,
    status: early || complete ? 'SUCCESS' : 'NO_CONTENT_PATHS',
    candidateCount: candidates.length,
    candidates,
    earlyStopResult: early ? { ...findResult(early), rawReference: 'fixture-payload' } : null,
    completeTraversalResult: complete ? findResult(complete) : null,
  };
}

export async function summarizeCapture(fixture, fixturePath = '<fixture>') {
  const summary = await collectAnalysis(fixture, fixturePath);
  delete summary.candidates;
  delete summary.earlyStopResult;
  delete summary.completeTraversalResult;
  return summary;
}

export async function analyzeFixture(fixture, fixturePath = '<fixture>') {
  const analysis = await collectAnalysis(fixture, fixturePath);
  const { earlyStopResult, completeTraversalResult, ...summary } = analysis;
  return { ...summary, currentResolver: { earlyStopResult, completeTraversalResult } };
}

function parseCliArgs(argv) {
  const options = { fixtures: null, output: null };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--fixtures' || argument === '--output') {
      const value = argv[++index];
      if (!value || value.startsWith('--')) throw new Error(`${argument} 必須提供路徑`);
      const key = argument.slice(2);
      if (options[key]) throw new Error(`參數不可重複：${argument}`);
      options[key] = value;
    } else throw new Error(`未知參數：${argument}`);
  }
  if (!options.fixtures || !options.output) throw new Error('必須提供 --fixtures 與 --output');
  return options;
}

function resolveOutputPath(outputPath, fixtureRoot) {
  const root = resolveFixtureRoot(fixtureRoot);
  if (path.extname(outputPath).toLowerCase() !== '.json')
    throw new Error('output 必須是 JSON file');
  const parent = fs.realpathSync.native(path.dirname(path.resolve(outputPath)));
  if (!fs.statSync(parent).isDirectory()) throw new Error(`output parent 必須是目錄：${parent}`);
  const absolutePath = path.join(parent, path.basename(outputPath));
  if (isContainedPath(root, absolutePath)) throw new Error('output 必須位於 fixture root 外部');
  const target = fs.lstatSync(absolutePath, { throwIfNoEntry: false });
  if (target && (target.isSymbolicLink() || !target.isFile()))
    throw new Error(`output 必須是 regular file：${absolutePath}`);
  return absolutePath;
}

function writeReportAtomically(outputPath, report) {
  const temporaryPath = path.join(
    path.dirname(outputPath),
    `.${path.basename(outputPath)}.${process.pid}.${crypto.randomUUID()}.tmp`
  );
  try {
    fs.writeFileSync(temporaryPath, `${JSON.stringify(report, null, 2)}\n`, { flag: 'wx' });
    fs.renameSync(temporaryPath, outputPath);
  } finally {
    fs.rmSync(temporaryPath, { force: true });
  }
}

async function runCli() {
  const options = parseCliArgs(process.argv.slice(2));
  const fixtureRoot = resolveFixtureRoot(options.fixtures);
  const outputPath = resolveOutputPath(options.output, fixtureRoot);
  const lockPath = `${outputPath}.lock`;
  const lockHandle = fs.openSync(lockPath, 'wx');
  try {
    const fixtureFiles = fs
      .readdirSync(fixtureRoot, { withFileTypes: true })
      .filter(entry => entry.isFile() && entry.name.toLowerCase().endsWith('.json'))
      .map(entry => path.join(fixtureRoot, entry.name))
      .sort();
    const reports = await Promise.all(
      fixtureFiles.map(file => analyzeFixture(loadFixture(file, fixtureRoot), file))
    );
    writeReportAtomically(outputPath, { schemaVersion: ANALYSIS_SCHEMA_VERSION, reports });
    process.stdout.write(`分析完成：${reports.length} fixtures → ${outputPath}\n`);
  } finally {
    fs.closeSync(lockHandle);
    fs.rmSync(lockPath, { force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli().catch(error => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
