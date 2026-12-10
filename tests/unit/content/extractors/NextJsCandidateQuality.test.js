/**
 * @jest-environment node
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { NextJsExtractor } from '../../../../scripts/content/extractors/NextJsExtractor.js';
import {
  analyzeFixture,
  loadFixture,
  summarizeCapture,
} from '../../../../tools/analyze-nextjs-candidate-fixtures.mjs';

const __filename = fileURLToPath(import.meta.url);
const testDirectory = path.dirname(__filename);
const fixtureRoot = path.resolve(testDirectory, '../../../fixtures/json/nextjs-candidate-quality');

describe('Next.js candidate quality investigation analyzer', () => {
  test('loads public capture metadata without treating it as production evidence', () => {
    const fixture = loadFixture(path.join(fixtureRoot, 'nextjs-official-blog.json'));

    expect(fixture._meta).toMatchObject({
      sourceStatus: 'SUCCESS',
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
    const fixture = loadFixture(fixturePath);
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
    const blocked = loadFixture(blockedPath);
    const blockedReport = await summarizeCapture(blocked, blockedPath);
    const publicPath = path.join(fixtureRoot, 'nextjs-official-blog.json');
    const publicCapture = loadFixture(publicPath);
    const publicReport = await summarizeCapture(publicCapture, publicPath);

    expect(blockedReport).toMatchObject({ status: 'BLOCKED', wafStatus: 'blocked' });
    expect(publicReport).toMatchObject({ status: 'NO_CONTENT_PATHS', wafStatus: 'clear' });
    expect(blockedReport.status).not.toBe(publicReport.status);
  });

  test('records HK01 infinite-scroll articles as different content, not a fuller candidate', async () => {
    const fixturePath = path.join(fixtureRoot, 'hk01-infinite-article-dom.json');
    const fixture = loadFixture(fixturePath);
    const report = await analyzeFixture(fixture, fixturePath);

    expect(report).toMatchObject({ status: 'SUCCESS', framework: 'nextjs-pages-router' });
    expect(report.identityEvidence).toMatchObject({ classification: 'different-content' });
    expect(report.currentResolver.earlyStopResult).toMatchObject({
      articlePath: 'props.initialProps.pageProps.article',
    });
    expect(fixture.domObservation.afterScroll.map(article => article.articleId)).toEqual([
      60_408_632, 60_408_714,
    ]);
    expect(fixture.domObservation.urlAfterScrollUnchanged).toBe(true);
  });

  test('keeps the initial structured article when a second DOM article is appended', () => {
    const fixture = loadFixture(path.join(fixtureRoot, 'hk01-infinite-article-dom.json'));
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
      .readdirSync(fixtureRoot)
      .filter(file => file.endsWith('.json'))
      .map(file => path.join(fixtureRoot, file));

    expect(fixtureFiles.length).toBeGreaterThanOrEqual(4);
    for (const fixturePath of fixtureFiles) {
      expect(() => loadFixture(fixturePath)).not.toThrow();
      expect(fs.statSync(fixturePath).size).toBeLessThan(20_000);
    }
  });
});
