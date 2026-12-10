import fs from 'node:fs';
import path from 'node:path';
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

export function loadFixture(fixturePath) {
  const absolutePath = path.resolve(fixturePath);
  const fixture = JSON.parse(fs.readFileSync(absolutePath, 'utf8'));
  assertObject(fixture, absolutePath);
  assertObject(fixture._meta, `${absolutePath}._meta`);
  assertObject(fixture.capture, `${absolutePath}.capture`);
  if (fixture.payload !== null && fixture.payload !== undefined) {
    assertObject(fixture.payload, `${absolutePath}.payload`);
  }
  return fixture;
}

function validateClassification(classification) {
  if (!CLASSIFICATIONS.includes(classification)) {
    throw new Error(`未知 candidate classification：${classification}`);
  }
}

function getCandidateIdentity(fixture) {
  const evidence = fixture._meta.identityEvidence || {};
  const classification = evidence.classification || 'unresolved';
  validateClassification(classification);
  return { classification, reason: evidence.reason || null };
}

function getTargets(payload) {
  if (!payload) {
    return [];
  }
  return payload.appRouterFragments ? [...payload.appRouterFragments, payload] : [payload];
}

function getRawShape(value) {
  if (value === null || value === undefined) {
    return 'missing';
  }
  if (Array.isArray(value)) {
    return 'array';
  }
  if (typeof value === 'string') {
    return 'string';
  }
  if (typeof value !== 'object') {
    return typeof value;
  }
  return Object.keys(value).sort().slice(0, 20);
}

function getRawTextLength(value) {
  if (typeof value === 'string') {
    return value.length;
  }
  if (!value || typeof value !== 'object') {
    return 0;
  }
  const values = [
    value.content,
    value.body,
    value.markup,
    value.title,
    value.excerpt,
    value.description,
  ];
  const nestedBlocks = value.content?.model?.blocks;
  const blockText = Array.isArray(value.blocks)
    ? value.blocks.map(block => block?.text || block?.content || '').join('')
    : Array.isArray(nestedBlocks)
      ? nestedBlocks.map(block => block?.text || block?.content || '').join('')
      : '';
  return values.filter(item => typeof item === 'string').join('').length + blockText.length;
}

function isUsableByCurrentRule(value) {
  if (!value) {
    return false;
  }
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
  if (!value || typeof value !== 'object') {
    return { convertedBlockCount: 0, convertedTextLength: 0 };
  }
  const blocks = NextJsExtractor._processArticleContent(value);
  const convertedTextLength = blocks.map(block => JSON.stringify(block)).join('').length;
  return { convertedBlockCount: blocks.length, convertedTextLength };
}

function getCurrentResolverResult(payload, earlyStop, Resolver) {
  if (!payload) {
    return null;
  }
  return Resolver.findArticleData(payload, { earlyStop });
}

async function findCandidateRows(fixture) {
  const { NEXTJS_CONFIG, Resolver, NextJsExtractor } = await getProductionModules();
  const payload = fixture.payload;
  const targets = getTargets(payload);
  const identity = getCandidateIdentity(fixture);
  const candidates = [];
  targets.forEach((target, targetIndex) => {
    if (!target || typeof target !== 'object') {
      return;
    }
    NEXTJS_CONFIG.ARTICLE_PATHS.forEach(articlePath => {
      const value = Resolver.getValueByPath(target, articlePath);
      if (value === undefined || value === null) {
        return;
      }
      const converted = convertCandidate(value, NextJsExtractor);
      candidates.push({
        targetIndex,
        articlePath,
        rawShape: getRawShape(value),
        title: value?.title || null,
        canonicalIdentity: identity.reason,
        rawTextLength: getRawTextLength(value),
        convertedBlockCount: converted.convertedBlockCount,
        convertedTextLength: converted.convertedTextLength,
        usableByCurrentRule: isUsableByCurrentRule(value),
        completeHypothesis: converted.convertedBlockCount >= NEXTJS_CONFIG.MIN_VALID_BLOCKS,
        classification: identity.classification,
      });
    });
  });
  return candidates;
}

export async function summarizeCapture(fixture, fixturePath = '<fixture>') {
  const status = fixture._meta.sourceStatus || 'NO_STATE_FOUND';
  const wafStatus = fixture.capture.wafStatus || 'clear';
  if (status === 'BLOCKED' || wafStatus === 'blocked') {
    return {
      schemaVersion: ANALYSIS_SCHEMA_VERSION,
      status: 'BLOCKED',
      wafStatus: 'blocked',
      fixturePath,
      title: fixture.capture.title || null,
      candidateCount: 0,
    };
  }
  const candidates = fixture.payload ? await findCandidateRows(fixture) : [];
  const reportStatus = candidates.length > 0 ? 'SUCCESS' : 'NO_CONTENT_PATHS';
  return {
    schemaVersion: ANALYSIS_SCHEMA_VERSION,
    status: reportStatus,
    wafStatus,
    fixturePath,
    url: fixture.capture.url || null,
    finalUrl: fixture.capture.finalUrl || null,
    title: fixture.capture.title || null,
    framework: fixture._meta.framework || 'unknown',
    candidateCount: candidates.length,
  };
}

export async function analyzeFixture(fixture, fixturePath = '<fixture>') {
  const summary = await summarizeCapture(fixture, fixturePath);
  if (summary.status !== 'SUCCESS') {
    return summary;
  }
  const candidates = await findCandidateRows(fixture);
  const { Resolver } = await getProductionModules();
  const earlyStopResult = getCurrentResolverResult(fixture.payload, true, Resolver);
  const completeResult = getCurrentResolverResult(fixture.payload, false, Resolver);
  const findResult = result =>
    candidates.find(candidate => {
      const target = getTargets(fixture.payload)[candidate.targetIndex];
      return Resolver.getValueByPath(target, candidate.articlePath) === result;
    });
  return {
    ...summary,
    payloadSource: fixture._meta.payloadSources || [],
    identityEvidence: fixture._meta.identityEvidence || null,
    candidates,
    currentResolver: {
      earlyStopResult: earlyStopResult
        ? { ...findResult(earlyStopResult), rawReference: 'fixture-payload' }
        : null,
      completeTraversalResult: completeResult ? findResult(completeResult) : null,
    },
  };
}

function parseCliArgs(argv) {
  const options = { fixtures: null, output: null };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--fixtures') {
      options.fixtures = argv[++index];
    } else if (argv[index] === '--output') {
      options.output = argv[++index];
    } else {
      throw new Error(`未知參數：${argv[index]}`);
    }
  }
  if (!options.fixtures || !options.output) {
    throw new Error('必須提供 --fixtures 與 --output');
  }
  return options;
}

async function runCli() {
  const options = parseCliArgs(process.argv.slice(2));
  const fixtureFiles = fs
    .readdirSync(options.fixtures)
    .filter(file => file.endsWith('.json'))
    .sort()
    .map(file => path.join(options.fixtures, file));
  const reports = await Promise.all(
    fixtureFiles.map(file => analyzeFixture(loadFixture(file), file))
  );
  fs.writeFileSync(
    options.output,
    `${JSON.stringify({ schemaVersion: ANALYSIS_SCHEMA_VERSION, reports }, null, 2)}\n`
  );
  process.stdout.write(`分析完成：${reports.length} fixtures → ${options.output}\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runCli().catch(error => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
