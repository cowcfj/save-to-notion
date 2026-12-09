/**
 * ContentExtractor - 內容提取入口
 *
 * 職責:
 * - 協調內容提取流程
 * - 根據頁面類型選擇提取策略 (Readability vs Markdown/Technical)
 * - 整合 ReadabilityAdapter 和 MetadataExtractor
 * - 返回標準化的提取結果
 */

import Logger from '../../utils/Logger.js';
import {
  parseArticleWithReadability,
  isContentGood,
  findContentCmsFallback,
  extractLargestListFallback,
} from './ReadabilityAdapter.js';
import { MetadataExtractor } from './MetadataExtractor.js';
import { MarkdownExtractor } from './MarkdownExtractor.js';
import { NextJsExtractor } from './NextJsExtractor.js';
import { detectPageComplexity, selectExtractor } from '../../utils/pageComplexityDetector.js';
import { waitForDOMStability } from '../../highlighter/utils/domStability.js';
import { DOM_STABILITY } from '../../config/shared/content.js';

const buildNextJsResult = (doc, nextResult) => {
  const baseMetadata = MetadataExtractor.extract(doc, null);
  const nextMetadata = nextResult.metadata || {};
  const finalMetadata = { ...baseMetadata, ...nextMetadata };

  if (nextMetadata.byline) {
    finalMetadata.author = nextMetadata.byline;
  }

  return {
    content: nextResult.content, // HTML (可能為空)
    blocks: nextResult.blocks, // Notion Blocks
    type: nextResult.type, // 'nextjs'
    metadata: finalMetadata,
    rawArticle: nextResult.rawArticle,
    debug: {
      extractor: 'nextjs',
    },
  };
};

const logNextJsDetected = action => {
  Logger.log('檢測到 Next.js 網站，嘗試結構化提取', { action });
};

const logNextJsFallback = action => {
  Logger.info('Next.js 結構化提取未返回有效結果，回退到標準流程', { action });
};

const logNextJsError = (action, error) => {
  Logger.warn('Next.js 偵測/抽取失敗，改以標準抽取處理', {
    action,
    error: error.message,
  });
};

const runStandardExtraction = (doc, action) => {
  let markdownCandidates;
  const complexity = detectPageComplexity(doc, candidates => {
    markdownCandidates = candidates;
  });
  const selection = selectExtractor(complexity);

  Logger.log('頁面分析結果', {
    action,
    extractor: selection.extractor,
    confidence: `${selection.confidence}%`,
  });

  let result = null;

  if (selection.extractor === 'markdown') {
    const container =
      markdownCandidates === undefined
        ? undefined
        : MarkdownExtractor.findContainer(doc, markdownCandidates);
    result = ContentExtractor.extractTechnicalContent(doc, container);
  }

  if (!result) {
    result = ContentExtractor.extractReadability(doc);
  }

  const metadata = MetadataExtractor.extract(doc, result ? result.rawArticle : null);

  return {
    content: result ? result.content : null,
    type: result ? result.type : 'html', // 'html' or 'markdown'
    metadata,
    rawArticle: result ? result.rawArticle : null,
    debug: {
      complexity,
      selection,
    },
  };
};

const runNextJsExtraction = (doc, action) => {
  try {
    if (NextJsExtractor.detect(doc)) {
      logNextJsDetected(action);
      const nextResult = NextJsExtractor.extract(doc);
      if (nextResult) {
        return buildNextJsResult(doc, nextResult);
      }
      logNextJsFallback(action);
    }
  } catch (error) {
    logNextJsError(action, error);
  }

  return null;
};

const runNextJsExtractionAsync = async (doc, action) => {
  try {
    if (NextJsExtractor.detect(doc)) {
      logNextJsDetected(action);
      const nextResult = await NextJsExtractor.extractAsync(doc);
      if (nextResult) {
        return buildNextJsResult(doc, nextResult);
      }
      logNextJsFallback(action);
      await waitForDOMStability({
        stabilityThresholdMs: DOM_STABILITY.THRESHOLD_MS,
        maxWaitMs: DOM_STABILITY.MAX_WAIT_MS,
        initialGracePeriodMs: 0,
      });
    }
  } catch (error) {
    logNextJsError(action, error);
  }

  return null;
};

const ContentExtractor = {
  /**
   * 執行內容提取
   *
   * @param {Document} doc - DOM Document
   * @returns {object} 提取結果 { content, type, metadata, rawArticle, blocks? }
   *                   (blocks 為可選的預先提取 Notion 區塊)
   */
  extract(doc) {
    Logger.log('開始內容提取', { action: 'extract' });

    const nextResult = runNextJsExtraction(doc, 'extract');
    if (nextResult) {
      return nextResult;
    }

    return runStandardExtraction(doc, 'extract');
  },

  /**
   * 執行內容提取 (Async)
   *
   * @param {Document} doc - DOM Document
   * @returns {Promise<object>} 提取結果 { content, type, metadata, rawArticle, blocks? }
   *                   (blocks 為可選的預先提取 Notion 區塊)
   */
  async extractAsync(doc) {
    Logger.log('開始內容提取', { action: 'extractAsync' });

    const nextResult = await runNextJsExtractionAsync(doc, 'extractAsync');
    if (nextResult) {
      return nextResult;
    }

    return runStandardExtraction(doc, 'extractAsync');
  },

  /**
   * 使用 Readability 提取內容
   *
   * @param {Document} doc - DOM Document
   * @returns {object|null} 提取結果
   */
  extractReadability(doc) {
    Logger.log('執行 Readability 提取', { action: 'extractReadability' });

    // 使用 ReadabilityAdapter (包裝在 try-catch 中以確保 fallback 可以執行)
    let article = null;
    try {
      article = parseArticleWithReadability(doc);
    } catch (readabilityError) {
      Logger.info('Readability 解析失敗，將嘗試備案程序', {
        action: 'extractReadability',
        error: readabilityError.message,
      });
      // 繼續執行 fallback 邏輯
    }

    if (article && isContentGood(article)) {
      return {
        content: article.content,
        type: 'html',
        rawArticle: article,
      };
    }

    // 嘗試 Fallback
    Logger.info('Readability 質量檢查未通過，嘗試備案程序', { action: 'extractReadability' });

    const cmsContent = findContentCmsFallback();
    if (cmsContent) {
      Logger.log('利用 CMS 備案內容', { action: 'extractReadability' });
      return { content: cmsContent, type: 'html', rawArticle: null };
    }

    const listContent = extractLargestListFallback();
    if (listContent) {
      Logger.log('利用列表備案內容', { action: 'extractReadability' });
      return { content: listContent, type: 'html', rawArticle: null };
    }

    return null;
  },

  /**
   * 提取技術文檔/Markdown 內容
   * 委託給 MarkdownExtractor 處理 (支持 DOM 清洗和更精確的容器定位)
   *
   * @param {Document} doc - DOM Document
   * @param {Element|null} [container] - 已選定的容器，null 表示查無容器
   * @returns {object|null} 提取結果
   */
  extractTechnicalContent(doc, container) {
    return MarkdownExtractor.extract(doc, container);
  },
};

export { ContentExtractor };
