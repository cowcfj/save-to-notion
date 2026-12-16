/**
 * @vitest-environment node
 */
/* eslint-disable security/detect-non-literal-fs-filename -- fixture 讀取先通過 root 驗證；寫入路徑只來自每次測試專用的 mkdtemp 目錄。 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { NextJsExtractor } from '../../../../scripts/content/extractors/NextJsExtractor.js';
import {
  analyzeFixture,
  loadFixture,
  resolveFixtureFile,
  summarizeCapture,
} from '../../../../tools/analyze-nextjs-candidate-fixtures.mjs';

const __filename = fileURLToPath(import.meta.url);
const testDirectory = path.dirname(__filename);
const fixtureRoot = path.resolve(testDirectory, '../../../fixtures/json/nextjs-candidate-quality');
const toolPath = path.resolve(
  testDirectory,
  '../../../../tools/analyze-nextjs-candidate-fixtures.mjs'
);
let tempRoot;

beforeEach(() => {
  tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'nextjs-fixture-'));
});

afterEach(() => {
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

describe('Next.js candidate quality investigation analyzer', () => {
  test('loads public capture metadata without treating it as production evidence', () => {
    const fixture = loadFixture(path.join(fixtureRoot, 'nextjs-official-blog.json'), fixtureRoot);

    expect(fixture._meta).toMatchObject({
      sourceStatus: 'NO_STATE_FOUND',
      sourceKind: 'public-observation',
      framework: 'nextjs-app-router',
    });
    expect(fixture._meta.payloadSources[0]).toMatchObject({
      kind: 'app-router-rsc',
      fragmentCount: 65,
    });
    expect(fixture._meta.evidenceClass).toBe('public-observation');
  });

  test('replays known paths in target order and preserves annotated identity classes', async () => {
    const fixturePath = path.join(fixtureRoot, 'synthetic-summary-full.json');
    const fixture = loadFixture(fixturePath, fixtureRoot);
    const report = await analyzeFixture(fixture, fixturePath);

    expect(report.schemaVersion).toBe('complex-site-analysis/v1');
    expect(report.status).toBe('SUCCESS');
    expect(report.currentResolver).toMatchObject({
      earlyStopResult: {
        articlePath: 'props.pageProps.pageData',
        classification: 'same-article-summary-full',
      },
    });
    expect(report.candidates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          targetIndex: 0,
          articlePath: 'props.pageProps.pageData',
          classification: 'same-article-summary-full',
          usableByCurrentRule: true,
        }),
        expect.objectContaining({
          targetIndex: 0,
          articlePath: 'props.pageProps.article',
          classification: 'same-article-summary-full',
          usableByCurrentRule: true,
        }),
      ])
    );
    expect(
      report.candidates.find(candidate => candidate.articlePath === 'props.pageProps.pageData')
    ).toEqual(expect.objectContaining({ convertedBlockCount: 1 }));
    expect(
      report.candidates.find(candidate => candidate.articlePath === 'props.pageProps.article')
    ).toEqual(expect.objectContaining({ convertedBlockCount: 3 }));
  });

  test('keeps blocked captures separate from missing content paths', async () => {
    const blockedPath = path.join(fixtureRoot, 'blocked-vercel.json');
    const blocked = loadFixture(blockedPath, fixtureRoot);
    const blockedReport = await summarizeCapture(blocked, blockedPath);
    const publicPath = path.join(fixtureRoot, 'nextjs-official-blog.json');
    const publicCapture = loadFixture(publicPath, fixtureRoot);
    const publicReport = await summarizeCapture(publicCapture, publicPath);

    expect(blockedReport).toMatchObject({ status: 'BLOCKED', wafStatus: 'blocked' });
    expect(publicReport).toMatchObject({ status: 'NO_STATE_FOUND', wafStatus: 'clear' });
    expect(blockedReport.status).not.toBe(publicReport.status);
    expect(blockedReport).not.toHaveProperty('candidates');
    expect(publicReport).not.toHaveProperty('currentResolver');
  });

  test('records HK01 infinite-scroll articles as different content, not a fuller candidate', async () => {
    const fixturePath = path.join(fixtureRoot, 'hk01-infinite-article-dom.json');
    const fixture = loadFixture(fixturePath, fixtureRoot);
    const report = await analyzeFixture(fixture, fixturePath);

    expect(report).toMatchObject({ status: 'SUCCESS', framework: 'nextjs-pages-router' });
    expect(report.identityEvidence).toMatchObject({ classification: 'different-content' });
    expect(report.currentResolver.earlyStopResult).toMatchObject({
      articlePath: 'props.initialProps.pageProps.article',
      classification: 'same-article-equivalent',
    });
    expect(report.candidates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          articlePath: 'props.initialProps.pageProps.article',
          classification: 'same-article-equivalent',
        }),
      ])
    );
    expect(report.candidates).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ classification: 'different-content' })])
    );
    expect(fixture.domObservation.afterScroll.map(article => article.articleId)).toEqual([
      60_408_632, 60_408_714,
    ]);
    expect(fixture.domObservation.urlAfterScrollUnchanged).toBe(true);
  });

  test('keeps the initial structured article when a second DOM article is appended', () => {
    const fixture = loadFixture(
      path.join(fixtureRoot, 'hk01-infinite-article-dom.json'),
      fixtureRoot
    );
    const html = `
      <title>${fixture.capture.title}</title>
      <script id="__NEXT_DATA__" type="application/json">${JSON.stringify(fixture.payload)}</script>
      <div id="article-body-60408632"><h1>${fixture.capture.title}</h1></div>
      <div id="article-body-60408714"><h1>${fixture.domObservation.afterScroll[1].title}</h1></div>
    `;
    const dom = new JSDOM(html, { url: fixture.capture.finalUrl });
    const result = NextJsExtractor.extract(dom.window.document);

    expect(result).toMatchObject({ type: 'nextjs', blocks: expect.any(Array) });
    expect(result.rawArticle.articleId).toBe(60_408_632);
    expect(result.rawArticle.title).toBe(fixture.capture.title);
    expect(result.rawArticle.articleId).not.toBe(60_408_714);
  });

  test('fixture files are valid JSON and remain small sanitized captures', () => {
    const fixtureFiles = fs
      .readdirSync(fixtureRoot, { withFileTypes: true })
      .filter(entry => entry.isFile() && entry.name.endsWith('.json'))
      .map(entry => resolveFixtureFile(path.join(fixtureRoot, entry.name), fixtureRoot));

    expect(fixtureFiles.length).toBeGreaterThanOrEqual(4);
    for (const fixturePath of fixtureFiles) {
      expect(() => loadFixture(fixturePath, fixtureRoot)).not.toThrow();
      expect(fs.statSync(fixturePath).size).toBeLessThan(20_000);
    }
  });

  test('rejects fixture paths outside the approved root, symlinks, directories, and non-JSON files', () => {
    const approvedRoot = path.join(tempRoot, 'fixtures');
    fs.mkdirSync(approvedRoot);
    const outsidePath = path.join(tempRoot, 'outside.json');
    const directoryPath = path.join(approvedRoot, 'directory.json');
    const textPath = path.join(approvedRoot, 'fixture.txt');
    const symlinkPath = path.join(approvedRoot, 'fixture-link.json');
    fs.writeFileSync(outsidePath, '{}');
    fs.mkdirSync(directoryPath);
    fs.writeFileSync(textPath, '{}');
    fs.symlinkSync(outsidePath, symlinkPath);
    fs.symlinkSync(tempRoot, path.join(approvedRoot, 'escape'), 'dir');
    expect(() => loadFixture(outsidePath, approvedRoot)).toThrow(/fixture root/);
    expect(() => loadFixture(directoryPath, approvedRoot)).toThrow(/regular JSON/);
    expect(() => loadFixture(textPath, approvedRoot)).toThrow(/JSON/);
    expect(() => loadFixture(symlinkPath, approvedRoot)).toThrow(/symlink/);
    expect(() => loadFixture(path.join(approvedRoot, 'escape/outside.json'), approvedRoot)).toThrow(
      /symlink escape/
    );
  });

  test('preserves NO_STATE_FOUND and includes evidence metadata in non-success reports', async () => {
    const fixturePath = path.join(fixtureRoot, 'nextjs-official-blog.json');
    const fixture = loadFixture(fixturePath, fixtureRoot);
    const report = await analyzeFixture(fixture, fixturePath);

    expect(report).toMatchObject({
      status: 'NO_STATE_FOUND',
      payloadSource: expect.any(Array),
      identityEvidence: expect.objectContaining({ classification: 'unresolved' }),
    });
  });

  test('counts semantic raw and converted text while ignoring metadata-only blocks', async () => {
    const fixturePath = path.join(fixtureRoot, 'synthetic-summary-full.json');
    const fixture = loadFixture(fixturePath, fixtureRoot);
    const report = await analyzeFixture(fixture, fixturePath);
    const summary = report.candidates.find(
      candidate => candidate.articlePath === 'props.pageProps.pageData'
    );
    const full = report.candidates.find(
      candidate => candidate.articlePath === 'props.pageProps.article'
    );

    expect(summary).toEqual(expect.objectContaining({ rawTextLength: 2, convertedTextLength: 2 }));
    expect(full).toEqual(expect.objectContaining({ rawTextLength: 9, convertedTextLength: 9 }));
  });

  test('counts HK01 summary and nested htmlTokens without title metadata', async () => {
    const fixturePath = path.join(fixtureRoot, 'hk01-infinite-article-dom.json');
    const report = await analyzeFixture(loadFixture(fixturePath, fixtureRoot));

    expect(report.candidates[0]).toMatchObject({ rawTextLength: 8, convertedTextLength: 8 });
  });

  test.each([
    { blockType: 'summary', summary: ['使用 <Component>'] },
    { blockType: 'text', htmlTokens: [[{ content: '使用 <Component>' }]] },
  ])('preserves literal markup-like text in $blockType blocks', async block => {
    const fixture = loadFixture(path.join(fixtureRoot, 'synthetic-summary-full.json'), fixtureRoot);
    fixture.payload.props.pageProps.pageData = { blocks: [block] };
    const report = await analyzeFixture(fixture);

    expect(report.candidates[0]).toMatchObject({ rawTextLength: 14, convertedTextLength: 14 });
  });

  test('matches production HTML semantics for paragraph text while retaining decoded fields', async () => {
    const fixture = loadFixture(path.join(fixtureRoot, 'synthetic-summary-full.json'), fixtureRoot);
    fixture.payload.props.pageProps.pageData = {
      blocks: [{ blockType: 'paragraph', text: '使用 <Component>' }],
    };
    const report = await analyzeFixture(fixture);

    expect(report.candidates[0]).toMatchObject({ rawTextLength: 14, convertedTextLength: 3 });
  });

  test('assigns zero text length to textless image and metadata blocks', async () => {
    const fixture = loadFixture(path.join(fixtureRoot, 'synthetic-summary-full.json'), fixtureRoot);
    fixture.payload.props.pageProps.pageData = {
      title: '不計入正文的標題',
      author: '不計入正文的作者',
      blocks: [
        { blockType: 'image', image: { url: 'https://fixture.invalid/image.jpg' } },
        { blockType: 'heading', text: '' },
        { blockType: 'related' },
      ],
    };
    const report = await analyzeFixture(fixture);

    expect(report.candidates[0]).toMatchObject({
      rawTextLength: 0,
      convertedTextLength: 0,
      convertedBlockCount: 2,
    });
  });

  test.each([
    ['blocked-vercel.json', 'BLOCKED'],
    ['stale-next-data.json', 'NO_CONTENT_PATHS'],
    ['nextjs-official-blog.json', 'NO_STATE_FOUND'],
  ])('retains provenance and identity evidence for %s', async (filename, status) => {
    const fixture = loadFixture(path.join(fixtureRoot, filename), fixtureRoot);
    const report = await analyzeFixture(fixture);

    expect(report).toMatchObject({
      status,
      payloadSource: fixture._meta.payloadSources || [],
      identityEvidence: fixture._meta.identityEvidence,
      sourceKind: fixture._meta.sourceKind,
      evidenceClass: fixture._meta.evidenceClass,
    });
    expect(report.currentResolver).toEqual({
      earlyStopResult: null,
      completeTraversalResult: null,
    });
  });

  test('keeps NO_STATE_FOUND even if untrusted payload contains candidates', async () => {
    const fixture = loadFixture(path.join(fixtureRoot, 'synthetic-summary-full.json'), fixtureRoot);
    fixture._meta.sourceStatus = 'NO_STATE_FOUND';
    const report = await analyzeFixture(fixture);

    expect(report).toMatchObject({ status: 'NO_STATE_FOUND', candidateCount: 0, candidates: [] });
  });

  test('uses each candidate identity evidence and leaves unannotated candidates unresolved', async () => {
    const fixture = loadFixture(path.join(fixtureRoot, 'synthetic-summary-full.json'), fixtureRoot);
    fixture._meta.candidateEvidence = {
      '0:props.pageProps.article': {
        classification: 'different-content',
        reason: '這個候選另有明確的文章身分證據',
      },
    };
    const report = await analyzeFixture(fixture);

    expect(report.candidates).toEqual([
      expect.objectContaining({
        articlePath: 'props.pageProps.pageData',
        classification: 'unresolved',
      }),
      expect.objectContaining({
        articlePath: 'props.pageProps.article',
        classification: 'different-content',
      }),
    ]);
  });

  test('retains unusable metadata candidates without reporting resolver success', async () => {
    const fixture = loadFixture(path.join(fixtureRoot, 'synthetic-summary-full.json'), fixtureRoot);
    fixture.payload = {
      props: { pageProps: { article: { title: '只有 metadata', author: '作者' } } },
    };
    const report = await analyzeFixture(fixture);

    expect(report).toMatchObject({
      status: 'NO_CONTENT_PATHS',
      candidateCount: 1,
      sourceKind: 'synthetic-control',
      evidenceClass: 'synthetic-control',
      candidates: [expect.objectContaining({ usableByCurrentRule: false })],
      currentResolver: { earlyStopResult: null, completeTraversalResult: null },
    });
  });

  test('keeps heuristic resolver results when no configured article path matches', async () => {
    const fixture = {
      _meta: {
        sourceStatus: 'SUCCESS',
        framework: 'nextjs-pages-router',
        identityEvidence: { classification: 'unresolved', reason: 'heuristic fixture' },
      },
      capture: {
        url: 'https://fixture.invalid/heuristic',
        finalUrl: 'https://fixture.invalid/heuristic',
      },
      payload: {
        customArticle: {
          title: 'Heuristic',
          blocks: [{ text: '一' }, { text: '二' }, { text: '三' }],
        },
      },
    };
    const report = await analyzeFixture(fixture);

    expect(report).toMatchObject({ status: 'SUCCESS', candidateCount: 1 });
    expect(report.candidates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ candidateSource: 'heuristic', articlePath: '<heuristic>' }),
      ])
    );
    expect(report.currentResolver.earlyStopResult).toEqual(
      expect.objectContaining({ candidateSource: 'heuristic', articlePath: '<heuristic>' })
    );
  });

  test('replays the earliest competing app-router target', async () => {
    const fixturePath = path.join(fixtureRoot, 'synthetic-summary-full.json');
    const fixture = loadFixture(fixturePath, fixtureRoot);
    fixture.payload.appRouterFragments = [
      { props: { pageProps: { article: { title: '前方候選', body: '前方內容' } } } },
      { props: { pageProps: { pageData: { title: '後方候選', body: '後方內容' } } } },
    ];
    const report = await analyzeFixture(fixture, fixturePath);

    expect(report.currentResolver.earlyStopResult).toEqual(
      expect.objectContaining({ targetIndex: 0, articlePath: 'props.pageProps.article' })
    );
    expect(report.currentResolver.earlyStopResult.title).toBe('前方候選');
    expect(report.currentResolver.completeTraversalResult.title).toBe('前方候選');
  });

  test('runs the CLI from a path containing spaces and releases its output lock', () => {
    const outputPath = path.join(tempRoot, 'report.json');
    const linkedRepo = path.join(tempRoot, 'repo with spaces');
    fs.symlinkSync(path.resolve(testDirectory, '../../../..'), linkedRepo, 'dir');
    const linkedTool = path.join(linkedRepo, 'tools/analyze-nextjs-candidate-fixtures.mjs');
    execFileSync(
      process.execPath,
      ['--preserve-symlinks-main', linkedTool, '--fixtures', fixtureRoot, '--output', outputPath],
      {
        encoding: 'utf8',
      }
    );
    expect(JSON.parse(fs.readFileSync(outputPath, 'utf8')).reports).toHaveLength(5);
    expect(fs.existsSync(`${outputPath}.lock`)).toBe(false);
  });

  test('rejects an occupied output without deleting another writer lock or altering its report', () => {
    const outputPath = path.join(tempRoot, 'report.json');
    const lockPath = `${outputPath}.lock`;
    fs.writeFileSync(outputPath, '{"previous":true}');
    fs.writeFileSync(lockPath, 'other writer');

    expect(() =>
      execFileSync(
        process.execPath,
        [toolPath, '--fixtures', fixtureRoot, '--output', outputPath],
        { stdio: 'pipe' }
      )
    ).toThrow();
    expect(fs.readFileSync(outputPath, 'utf8')).toBe('{"previous":true}');
    expect(fs.readFileSync(lockPath, 'utf8')).toBe('other writer');
  });

  test('preserves the previous report and cleans temporary files when atomic replacement fails', () => {
    const outputPath = path.join(tempRoot, 'report.json');
    const preload = path.join(tempRoot, 'fail-rename.mjs');
    fs.writeFileSync(outputPath, '{"previous":true}');
    fs.writeFileSync(
      preload,
      "import fs from 'node:fs'; fs.renameSync = () => { throw new Error('injected replacement failure'); };\n"
    );

    expect(() =>
      execFileSync(
        process.execPath,
        ['--import', preload, toolPath, '--fixtures', fixtureRoot, '--output', outputPath],
        { stdio: 'pipe' }
      )
    ).toThrow();
    expect(fs.readFileSync(outputPath, 'utf8')).toBe('{"previous":true}');
    expect(fs.readdirSync(tempRoot).toSorted((left, right) => left.localeCompare(right))).toEqual([
      'fail-rename.mjs',
      'report.json',
    ]);
  });

  test.each(['report.json', 'alias/report.json'])(
    'rejects an output under the fixture root: %s',
    relativeOutput => {
      const inputRoot = path.join(tempRoot, 'fixtures');
      fs.mkdirSync(inputRoot);
      fs.symlinkSync(inputRoot, path.join(inputRoot, 'alias'), 'dir');
      const outputPath = path.join(inputRoot, relativeOutput);

      expect(() =>
        execFileSync(
          process.execPath,
          [toolPath, '--fixtures', inputRoot, '--output', outputPath],
          { stdio: 'pipe' }
        )
      ).toThrow();
      expect(fs.existsSync(outputPath)).toBe(false);
    }
  );

  test('ignores directories, symlinks, and non-JSON entries during CLI discovery', () => {
    const inputRoot = path.join(tempRoot, 'fixtures');
    const outputPath = path.join(tempRoot, 'report.json');
    fs.mkdirSync(inputRoot);
    fs.copyFileSync(
      path.join(fixtureRoot, 'blocked-vercel.json'),
      path.join(inputRoot, 'valid.json')
    );
    fs.mkdirSync(path.join(inputRoot, 'directory.json'));
    fs.writeFileSync(path.join(inputRoot, 'ignored.txt'), 'not JSON');
    fs.symlinkSync(
      path.join(fixtureRoot, 'blocked-vercel.json'),
      path.join(inputRoot, 'outside.json')
    );

    execFileSync(process.execPath, [toolPath, '--fixtures', inputRoot, '--output', outputPath]);
    expect(JSON.parse(fs.readFileSync(outputPath, 'utf8')).reports).toEqual([
      expect.objectContaining({
        status: 'BLOCKED',
        fixturePath: expect.stringContaining('valid.json'),
      }),
    ]);
  });

  test('preserves the previous report when fixture JSON is malformed', () => {
    const inputRoot = path.join(tempRoot, 'fixtures');
    const outputPath = path.join(tempRoot, 'report.json');
    fs.mkdirSync(inputRoot);
    fs.writeFileSync(path.join(inputRoot, 'invalid.json'), '{');
    fs.writeFileSync(outputPath, '{"previous":true}');

    expect(() =>
      execFileSync(process.execPath, [toolPath, '--fixtures', inputRoot, '--output', outputPath], {
        stdio: 'pipe',
      })
    ).toThrow();
    expect(fs.readFileSync(outputPath, 'utf8')).toBe('{"previous":true}');
    expect(fs.existsSync(`${outputPath}.lock`)).toBe(false);
  });

  test('rejects a symlink output and leaves its target untouched', () => {
    const targetPath = path.join(tempRoot, 'target.json');
    const outputPath = path.join(tempRoot, 'report.json');
    fs.writeFileSync(targetPath, '{"previous":true}');
    fs.symlinkSync(targetPath, outputPath);

    expect(() =>
      execFileSync(
        process.execPath,
        [toolPath, '--fixtures', fixtureRoot, '--output', outputPath],
        { stdio: 'pipe' }
      )
    ).toThrow();
    expect(fs.readFileSync(targetPath, 'utf8')).toBe('{"previous":true}');
    expect(fs.lstatSync(outputPath).isSymbolicLink()).toBe(true);
  });

  test('fails CLI invocations with missing arguments', () => {
    expect(() =>
      execFileSync(process.execPath, [toolPath, '--fixtures'], { stdio: 'pipe' })
    ).toThrow();
    expect(fs.readdirSync(tempRoot)).toEqual([]);
  });
});
