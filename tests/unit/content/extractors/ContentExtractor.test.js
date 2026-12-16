/**
 * @vitest-environment jsdom
 */

import { vi } from 'vitest';

const parseArticleWithReadability = vi.fn();
const isContentGood = vi.fn();
const findContentCmsFallback = vi.fn();
const extractLargestListFallback = vi.fn();

const mockReadabilityAdapterModule = {
  parseArticleWithReadability,
  isContentGood,
  findContentCmsFallback,
  extractLargestListFallback,
  readabilityAdapter: {
    parseArticleWithReadability,
    isContentGood,
    findContentCmsFallback,
    extractLargestListFallback,
  },
  __esModule: true,
};

const MetadataExtractor = {
  extract: vi.fn(),
};
const mockMetadataExtractorModule = { MetadataExtractor };

const NextJsExtractor = {
  detect: vi.fn(),
  extract: vi.fn(),
  extractAsync: vi.fn(),
};
const mockNextJsExtractorModule = { NextJsExtractor };

const { detectPageComplexity, selectExtractor } = {
  detectPageComplexity: vi.fn(),
  selectExtractor: vi.fn(),
};
const pageComplexityDetector = { detectPageComplexity, selectExtractor };
const mockPageComplexityDetectorModule = { detectPageComplexity, selectExtractor };

const domStability = {
  waitForDOMStability: vi.fn(() => Promise.resolve(true)),
};
const mockDomStabilityModule = domStability;

const Logger = {
  debug: vi.fn(),
  success: vi.fn(),
  start: vi.fn(),
  ready: vi.fn(),
  info: vi.fn(),
  log: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
};
const mockLoggerModule = {
  __esModule: true,
  default: Logger,
};

vi.doMock(
  '../../../../scripts/content/extractors/ReadabilityAdapter.js',
  () => mockReadabilityAdapterModule
);
vi.doMock(
  '../../../../scripts/content/extractors/MetadataExtractor.js',
  () => mockMetadataExtractorModule
);
vi.doMock(
  '../../../../scripts/content/extractors/NextJsExtractor.js',
  () => mockNextJsExtractorModule
);
vi.doMock(
  '../../../../scripts/utils/pageComplexityDetector.js',
  () => mockPageComplexityDetectorModule
);
vi.doMock('../../../../scripts/highlighter/utils/domStability.js', () => mockDomStabilityModule);
vi.doMock('../../../../scripts/utils/Logger.js', () => mockLoggerModule);

globalThis.Logger = Logger;

let ContentExtractor;
let DOM_STABILITY;

function setupFailingReadabilityExtraction({ cmsContent, listContent }) {
  pageComplexityDetector.detectPageComplexity.mockReturnValue({});
  pageComplexityDetector.selectExtractor.mockReturnValue({ extractor: 'readability' });

  parseArticleWithReadability.mockReturnValue({});
  isContentGood.mockReturnValue(false);
  findContentCmsFallback.mockReturnValue(cmsContent);

  if (listContent !== undefined) {
    extractLargestListFallback.mockReturnValue(listContent);
  }
}

beforeAll(async () => {
  ({ ContentExtractor } =
    await import('../../../../scripts/content/extractors/ContentExtractor.js'));
  ({ DOM_STABILITY } = await import('../../../../scripts/config/shared/content.js'));
});

describe('ContentExtractor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '';
  });

  describe('extract', () => {
    test('should use Readability when selected', () => {
      // Setup mocks
      pageComplexityDetector.detectPageComplexity.mockReturnValue({});
      pageComplexityDetector.selectExtractor.mockReturnValue({
        extractor: 'readability',
        confidence: 80,
      });

      parseArticleWithReadability.mockReturnValue({
        content: '<div>Article</div>',
        title: 'Title',
      });
      isContentGood.mockReturnValue(true);

      MetadataExtractor.extract.mockReturnValue({ title: 'Title' });

      const result = ContentExtractor.extract(document);

      expect(result.content).toBe('<div>Article</div>');
      expect(result.type).toBe('html');
      expect(parseArticleWithReadability).toHaveBeenCalled();
    });

    test.each([
      {
        name: 'should fallback to CMS content if Readability fails',
        cmsContent: '<div>CMS Content</div>',
        listContent: undefined,
        expectedContent: '<div>CMS Content</div>',
        expectedFallback: findContentCmsFallback,
      },
      {
        name: 'should fallback to List content if CMS fallback fails',
        cmsContent: null,
        listContent: '<ul><li>List Content</li></ul>',
        expectedContent: '<ul><li>List Content</li></ul>',
        expectedFallback: extractLargestListFallback,
      },
    ])('$name', ({ cmsContent, listContent, expectedContent, expectedFallback }) => {
      setupFailingReadabilityExtraction({ cmsContent, listContent });

      const result = ContentExtractor.extract(document);

      expect(result.content).toBe(expectedContent);
      expect(expectedFallback).toHaveBeenCalled();
    });

    test('should use Technical extraction when selected (markdown)', () => {
      pageComplexityDetector.detectPageComplexity.mockReturnValue({});
      pageComplexityDetector.selectExtractor.mockReturnValue({ extractor: 'markdown' });

      // Mock DOM for technical content
      document.body.innerHTML = '<div class="markdown-body">Technical Content</div>';

      const result = ContentExtractor.extract(document);

      expect(result.content).toBe('Technical Content');
      expect(result.type).toBe('html');
      // Should NOT call Readability if successful
      expect(parseArticleWithReadability).not.toHaveBeenCalled();
    });

    test('should fallback to Readability if Technical extraction fails (markdown)', () => {
      pageComplexityDetector.detectPageComplexity.mockReturnValue({});
      pageComplexityDetector.selectExtractor.mockReturnValue({ extractor: 'markdown' });

      // No technical content in DOM
      document.body.innerHTML = '<div>Normal Content</div>';

      parseArticleWithReadability.mockReturnValue({
        content: '<div>Readability</div>',
      });
      isContentGood.mockReturnValue(true);

      const result = ContentExtractor.extract(document);

      expect(result.content).toBe('<div>Readability</div>');
      expect(parseArticleWithReadability).toHaveBeenCalled();
    });

    test('should handle Next.js detection errors gracefully', () => {
      // Mock NextJsExtractor to throw
      NextJsExtractor.detect.mockImplementationOnce(() => {
        throw new Error('Next.js Error');
      });

      // Mock standard extraction flow
      pageComplexityDetector.detectPageComplexity.mockReturnValue({});
      pageComplexityDetector.selectExtractor.mockReturnValue({
        extractor: 'readability',
      });
      parseArticleWithReadability.mockReturnValue({ content: 'Fallback' });
      isContentGood.mockReturnValue(true);

      const result = ContentExtractor.extract(document);

      expect(result.content).toBe('Fallback');
      expect(Logger.warn).toHaveBeenCalledWith(
        expect.stringContaining('Next.js 偵測/抽取失敗'),
        expect.objectContaining({ error: 'Next.js Error' })
      );
    });

    test('should handle Readability parsing errors gracefully in extractReadability', () => {
      // This tests the try-catch block inside extractReadability
      pageComplexityDetector.detectPageComplexity.mockReturnValue({});
      pageComplexityDetector.selectExtractor.mockReturnValue({ extractor: 'readability' });

      // Mock parseArticleWithReadability to throw
      parseArticleWithReadability.mockImplementationOnce(() => {
        throw new Error('Readability Error');
      });

      // Should attempt fallback
      findContentCmsFallback.mockReturnValue('CMS Fallback');

      const result = ContentExtractor.extract(document);

      expect(result.content).toBe('CMS Fallback');
      expect(Logger.info).toHaveBeenCalledWith(
        expect.stringContaining('Readability 解析失敗'),
        expect.any(Object)
      );
    });
  });

  describe('extractAsync', () => {
    test('stale 時等待 DOM 穩定後回退 Readability', async () => {
      NextJsExtractor.detect.mockReturnValue(true);
      NextJsExtractor.extractAsync.mockResolvedValue(null);

      pageComplexityDetector.detectPageComplexity.mockReturnValue({});
      pageComplexityDetector.selectExtractor.mockReturnValue({
        extractor: 'readability',
        confidence: 80,
      });

      parseArticleWithReadability.mockReturnValue({
        content: '<div>Async Readability</div>',
      });
      isContentGood.mockReturnValue(true);

      MetadataExtractor.extract.mockReturnValue({ title: 'Async Title' });

      const result = await ContentExtractor.extractAsync(document);

      expect(domStability.waitForDOMStability).toHaveBeenCalled();
      expect(domStability.waitForDOMStability).toHaveBeenCalledWith({
        stabilityThresholdMs: DOM_STABILITY.THRESHOLD_MS,
        maxWaitMs: DOM_STABILITY.MAX_WAIT_MS,
        initialGracePeriodMs: 0,
      });
      expect(result.content).toBe('<div>Async Readability</div>');
    });
  });
});
