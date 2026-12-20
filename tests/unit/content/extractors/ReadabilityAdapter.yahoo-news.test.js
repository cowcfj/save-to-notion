/**
 * @vitest-environment jsdom
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { describe, expect, test } from 'vitest';
import {
  getDomainRules,
  parseArticleWithReadability,
} from '../../../../scripts/content/extractors/ReadabilityAdapter.js';

const fixturePath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../fixtures/html/yahoo-news-hk-recommended-content.html'
);

const loadFixtureDocument = () =>
  new JSDOM(fs.readFileSync(fixturePath, 'utf8'), {
    url: 'https://hk.news.yahoo.com/test-article.html',
  }).window.document;

describe('ReadabilityAdapter - Yahoo News HK', () => {
  test('應只提取正文並排除其他人也在看推薦區', () => {
    const document = loadFixtureDocument();
    const result = parseArticleWithReadability(document);

    expect(result.content).toContain('Yahoo 正文第一段');
    expect(result.content).toContain('Yahoo 正文第二段');
    expect(result.content).toContain('正文圖片圖說');
    expect(result.content).toContain('Yahoo 正文第三段');
    expect(result.content).not.toContain('其他人也在看');
    expect(result.content).not.toContain('推薦文章標題一');
    expect(result.content).not.toContain('推薦文章摘要五');
    expect(result.content).toContain('yahoo-news-hk.jpg');
  });

  test('正文容器聚焦只作用於 clone，不修改原始頁面 DOM', () => {
    const document = loadFixtureDocument();
    const originalRecommendation = document.querySelector('#module-coview');

    parseArticleWithReadability(document);

    expect(document.querySelector('.module-article-body')).not.toBeNull();
    expect(document.querySelector('#module-coview')).toBe(originalRecommendation);
    expect(originalRecommendation.textContent).toContain('推薦文章標題一');
  });

  test('缺少正文容器時應保留既有 Readability fallback 行為', () => {
    const document = loadFixtureDocument();
    document.querySelector('.module-article-body').remove();

    const result = parseArticleWithReadability(document);

    expect(result.content).toContain('其他人也在看');
  });

  test('應只對 Yahoo News HK 套用 domain rule', () => {
    expect(getDomainRules('hk.news.yahoo.com')).toEqual({
      container: '.module-article-body',
      remove: [],
    });
    expect(getDomainRules('news.yahoo.com')).toBeNull();
  });
});
