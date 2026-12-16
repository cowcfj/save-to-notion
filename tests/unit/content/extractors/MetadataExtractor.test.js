/**
 * @vitest-environment jsdom
 */

import { MetadataExtractor } from '../../../../scripts/content/extractors/MetadataExtractor.js';
import { DATA_SOURCE_MESSAGES } from '../../../../scripts/config/messages/dataSourceMessages.js';

describe('MetadataExtractor', () => {
  beforeEach(() => {
    document.title = '';
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });

  describe('extractTitle', () => {
    test('should prioritize Readability title if consistent with doc title', () => {
      document.title = 'Readability Title | Site Name';
      const result = MetadataExtractor.extractTitle(document, { title: 'Readability Title' });
      expect(result).toBe('Readability Title');
    });

    test('should fallback to document title if Readability title is inconsistent', () => {
      document.title = 'New Page Title | Site Name';
      // Readability gets stale title
      const result = MetadataExtractor.extractTitle(document, { title: 'Old Stale Title' });
      expect(result).toBe('New Page Title | Site Name');
    });

    test('should fallback to document title if Readability title is missing', () => {
      document.title = 'Doc Title';
      const result = MetadataExtractor.extractTitle(document, {});
      expect(result).toBe('Doc Title');
    });

    test('should fallback to default if no title', () => {
      const result = MetadataExtractor.extractTitle(document, {});
      expect(result).toBe(DATA_SOURCE_MESSAGES.UNTITLED_PAGE);
    });

    test('should accept short titles without consistency check', () => {
      document.title = 'Something Else';
      const result = MetadataExtractor.extractTitle(document, { title: 'News' });
      expect(result).toBe('News');
    });
  });

  describe('extractAuthor', () => {
    test('should prioritize Readability byline', () => {
      const result = MetadataExtractor.extractAuthor(document, { byline: 'John Doe' });
      expect(result).toBe('John Doe');
    });

    test('should extract from meta name="author"', () => {
      const meta = document.createElement('meta');
      meta.name = 'author';
      meta.content = 'Jane Doe';
      document.head.append(meta);

      const result = MetadataExtractor.extractAuthor(document, {});
      expect(result).toBe('Jane Doe');
    });

    test('should extract from meta property="article:author"', () => {
      const meta = document.createElement('meta');
      meta.setAttribute('property', 'article:author');
      meta.content = 'Author Name';
      document.head.append(meta);

      const result = MetadataExtractor.extractAuthor(document, {});
      expect(result).toBe('Author Name');
    });

    test('should preserve author selector priority over DOM order', () => {
      document.head.innerHTML = `
        <meta name="twitter:creator" content="@later">
        <meta property="article:author" content="Article Author">
        <meta name="author" content="Priority Author">
      `;

      const result = MetadataExtractor.extractAuthor(document, {});

      expect(result).toBe('Priority Author');
    });
  });

  describe('extractDescription', () => {
    test('should prioritize Readability excerpt', () => {
      const result = MetadataExtractor.extractDescription(document, { excerpt: 'Short summary' });
      expect(result).toBe('Short summary');
    });

    test('should extract from meta name="description"', () => {
      const meta = document.createElement('meta');
      meta.name = 'description';
      meta.content = 'Meta description';
      document.head.append(meta);

      const result = MetadataExtractor.extractDescription(document, {});
      expect(result).toBe('Meta description');
    });

    test('should preserve description selector priority over DOM order', () => {
      document.head.innerHTML = `
        <meta name="twitter:description" content="Twitter description">
        <meta property="og:description" content="OG description">
        <meta name="description" content="Priority description">
      `;

      const result = MetadataExtractor.extractDescription(document, {});

      expect(result).toBe('Priority description');
    });
  });

  describe('extractFavicon', () => {
    test('should extract from link rel="icon"', () => {
      const link = document.createElement('link');
      link.rel = 'icon';
      link.href = 'https://example.com/favicon.ico';
      document.head.append(link);

      const result = MetadataExtractor.extractFavicon(document);
      expect(result).toBe('https://example.com/favicon.ico');
    });

    test('should fallback to default favicon.ico', () => {
      const result = MetadataExtractor.extractFavicon(document);
      expect(result).toMatch(/\/favicon\.ico$/);
    });
  });

  describe('parseSizeString', () => {
    test('should parse "180x180" format', () => {
      expect(MetadataExtractor.parseSizeString('180x180')).toBe(180);
    });

    test('should return 999 for "any" (SVG)', () => {
      expect(MetadataExtractor.parseSizeString('any')).toBe(999);
      expect(MetadataExtractor.parseSizeString('ANY')).toBe(999);
    });

    test('should handle numeric strings', () => {
      expect(MetadataExtractor.parseSizeString('256')).toBe(256);
    });

    test('should return 0 for empty/invalid input', () => {
      expect(MetadataExtractor.parseSizeString('')).toBe(0);
      expect(MetadataExtractor.parseSizeString(null)).toBe(0);
    });
  });

  describe('selectBestIcon', () => {
    test('should return null for empty candidates', () => {
      expect(MetadataExtractor.selectBestIcon([])).toBeNull();
    });

    test('should return single candidate', () => {
      const candidates = [
        { url: 'https://example.com/icon.png', priority: 1, size: 180, type: '' },
      ];
      const result = MetadataExtractor.selectBestIcon(candidates);
      expect(result.url).toBe('https://example.com/icon.png');
    });

    test('should prefer SVG over PNG', () => {
      const candidates = [
        { url: 'https://example.com/icon.png', priority: 1, size: 180, type: 'image/png' },
        { url: 'https://example.com/icon.svg', priority: 2, size: 0, type: 'image/svg+xml' },
      ];
      const result = MetadataExtractor.selectBestIcon(candidates);
      expect(result.url).toBe('https://example.com/icon.svg');
    });

    test('should prefer larger size when format is same', () => {
      const candidates = [
        { url: 'https://example.com/icon-32.png', priority: 1, size: 32, type: 'image/png' },
        { url: 'https://example.com/icon-180.png', priority: 2, size: 180, type: 'image/png' },
      ];
      const result = MetadataExtractor.selectBestIcon(candidates);
      expect(result.url).toBe('https://example.com/icon-180.png');
    });

    test('should tolerate candidates missing url or type', () => {
      const candidates = [
        { priority: 1, size: 180 },
        { url: 'https://example.com/icon.webp', priority: 2, size: 180 },
      ];

      expect(() => MetadataExtractor.selectBestIcon(candidates)).not.toThrow();
    });

    test('should score icon format from URL path when query or hash is present', () => {
      const candidates = [
        { url: 'https://example.com/icon.png', priority: 1, size: 180, type: 'image/png' },
        { url: 'https://example.com/icon.svg?v=2#sprite', priority: 2, size: 180 },
      ];

      const result = MetadataExtractor.selectBestIcon(candidates);

      expect(result.url).toBe('https://example.com/icon.svg?v=2#sprite');
    });
  });

  describe('isValidImageUrl', () => {
    test('should return true for http/https URLs', () => {
      expect(MetadataExtractor.isValidImageUrl('https://example.com/image.png')).toBe(true);
      expect(MetadataExtractor.isValidImageUrl('http://example.com/image.jpg')).toBe(true);
    });

    test('should return false for invalid URLs', () => {
      expect(MetadataExtractor.isValidImageUrl('')).toBe(false);
      expect(MetadataExtractor.isValidImageUrl(null)).toBe(false);
      expect(MetadataExtractor.isValidImageUrl('ftp://example.com/file')).toBe(false);
      expect(MetadataExtractor.isValidImageUrl('data:image/png;base64,...')).toBe(false);
    });
  });

  describe('extractImageSrc', () => {
    test('should extract from src attribute', () => {
      const img = document.createElement('img');
      img.src = 'https://example.com/image.png';
      document.body.append(img);

      const result = MetadataExtractor.extractImageSrc(img);
      expect(result).toBe('https://example.com/image.png');
    });

    test('should extract from data-src (lazy loading)', () => {
      const img = document.createElement('img');
      img.dataset.src = 'https://example.com/lazy.png';
      document.body.append(img);

      const result = MetadataExtractor.extractImageSrc(img);
      expect(result).toBe('https://example.com/lazy.png');
    });

    test('should skip data: URLs', () => {
      const img = document.createElement('img');
      img.src = 'data:image/png;base64,abc123';
      document.body.append(img);

      const result = MetadataExtractor.extractImageSrc(img);
      expect(result).toBeNull();
    });

    test('should extract first picture source srcset candidate', () => {
      document.body.innerHTML = `
        <picture>
          <source srcset="https://example.com/large.jpg 2x, https://example.com/small.jpg 1x">
          <img alt="Hero">
        </picture>
      `;
      const img = document.querySelector('img');

      const result = MetadataExtractor.extractImageSrc(img);

      expect(result).toBe('https://example.com/large.jpg');
    });

    test('should continue through picture sources until a valid candidate is found', () => {
      document.body.innerHTML = `
        <picture>
          <source srcset="data:image/gif;base64,abc">
          <source data-srcset="https://example.com/fallback.webp 1x">
          <img alt="Hero">
        </picture>
      `;
      const img = document.querySelector('img');

      const result = MetadataExtractor.extractImageSrc(img);

      expect(result).toBe('https://example.com/fallback.webp');
    });
  });

  describe('isAvatarImage', () => {
    test('should detect avatar by class name', () => {
      const img = document.createElement('img');
      img.className = 'author-avatar';
      expect(MetadataExtractor.isAvatarImage(img)).toBe(true);
    });

    test('should detect avatar by parent class', () => {
      const div = document.createElement('div');
      div.className = 'profile-container';
      const img = document.createElement('img');
      div.append(img);
      document.body.append(div);

      expect(MetadataExtractor.isAvatarImage(img)).toBe(true);
    });

    test('should not flag large images as avatars', () => {
      const img = document.createElement('img');
      img.className = 'hero-image';
      // Mock dimensions (jsdom doesn't render, so naturalWidth/height are 0)
      Object.defineProperty(img, 'naturalWidth', { value: 800, configurable: true });
      Object.defineProperty(img, 'naturalHeight', { value: 600, configurable: true });

      expect(MetadataExtractor.isAvatarImage(img)).toBe(false);
    });

    test('should not treat zero-size jsdom images as small avatars', () => {
      const img = document.createElement('img');

      expect(MetadataExtractor.isAvatarImage(img)).toBe(false);
    });

    test('should return false when image is missing', () => {
      expect(MetadataExtractor.isAvatarImage(null)).toBe(false);
      expect(MetadataExtractor.isAvatarImage(undefined)).toBe(false);
    });
  });

  describe('extractSiteIcon', () => {
    test('should extract apple-touch-icon', () => {
      const link = document.createElement('link');
      link.rel = 'apple-touch-icon';
      link.href = 'https://example.com/apple-touch-icon.png';
      link.setAttribute('sizes', '180x180');
      document.head.append(link);

      const result = MetadataExtractor.extractSiteIcon(document);
      expect(result).toBe('https://example.com/apple-touch-icon.png');
    });

    test('should fallback to favicon.ico', () => {
      const result = MetadataExtractor.extractSiteIcon(document);
      expect(result).toMatch(/\/favicon\.ico$/);
    });

    test('should ignore data URL site icon candidates', () => {
      document.head.innerHTML = '<link rel="icon" href="data:image/png;base64,abc">';

      const result = MetadataExtractor.extractSiteIcon(document);

      expect(result).toMatch(/\/favicon\.ico$/);
    });

    test('should resolve relative site icon URLs against document base URI', () => {
      document.head.innerHTML = '<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">';

      const result = MetadataExtractor.extractSiteIcon(document);

      expect(result).toBe(`${globalThis.location.origin}/assets/icon.svg`);
    });
  });

  describe('extractFeaturedImage', () => {
    test('should extract featured image from common selectors', () => {
      document.body.innerHTML = `
        <article>
          <div class="featured-image">
            <img src="https://example.com/hero.jpg" alt="Hero">
          </div>
        </article>
      `;

      const result = MetadataExtractor.extractFeaturedImage(document);
      expect(result).toBe('https://example.com/hero.jpg');
    });

    test('should skip avatar images', () => {
      document.body.innerHTML = `
        <article>
          <div class="author-avatar">
            <img src="https://example.com/avatar.jpg" alt="Author">
          </div>
          <div class="featured-image">
            <img src="https://example.com/hero.jpg" alt="Hero">
          </div>
        </article>
      `;

      const result = MetadataExtractor.extractFeaturedImage(document);
      expect(result).toBe('https://example.com/hero.jpg');
    });

    test('should return null if no featured image found', () => {
      document.body.innerHTML = '<article><p>No images here</p></article>';
      const result = MetadataExtractor.extractFeaturedImage(document);
      expect(result).toBeNull();
    });
  });
});
