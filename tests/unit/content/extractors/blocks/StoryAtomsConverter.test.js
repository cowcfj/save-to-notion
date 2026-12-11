/**
 * @jest-environment jsdom
 */

import { jest } from '@jest/globals';

const loggerMock = {
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  log: jest.fn(),
};
const mockLoggerModule = {
  __esModule: true,
  default: loggerMock,
};

if (process.env.NODE_OPTIONS?.includes('--experimental-vm-modules')) {
  jest.unstable_mockModule('../../../../../scripts/utils/Logger.js', () => mockLoggerModule);
} else {
  jest.mock('../../../../../scripts/utils/Logger.js', () => mockLoggerModule);
}

let Logger;
let convertStoryAtoms;
let createBlockFromImageAtom;
let createBlockFromTextAtom;

beforeAll(async () => {
  ({ default: Logger } = await import('../../../../../scripts/utils/Logger.js'));
  ({ convertStoryAtoms, createBlockFromImageAtom, createBlockFromTextAtom } =
    await import('../../../../../scripts/content/extractors/blocks/StoryAtomsConverter.js'));
});

function makeDeps() {
  return {
    richTextChunkBuilder: jest.fn(text => [{ type: 'text', text: { content: text } }]),
    stripHtml: jest.fn(html => html.replaceAll(/<[^<>]*>/g, '')),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('StoryAtomsConverter', () => {
  describe('createBlockFromTextAtom', () => {
    test.each([
      ['p', 'paragraph'],
      ['h1', 'heading_1'],
      ['h2', 'heading_2'],
      ['h3', 'heading_3'],
      ['blockquote', 'quote'],
    ])('maps tagName=%s to block type=%s', (tagName, expectedType) => {
      const deps = makeDeps();
      const block = createBlockFromTextAtom({ content: '<p>Hello</p>', tagName }, deps);

      expect(block).toEqual({
        object: 'block',
        type: expectedType,
        [expectedType]: { rich_text: [{ type: 'text', text: { content: 'Hello' } }] },
      });
      expect(deps.stripHtml).toHaveBeenCalledWith('<p>Hello</p>');
      expect(deps.richTextChunkBuilder).toHaveBeenCalledWith('Hello');
    });

    test('falls back to paragraph when tagName is missing', () => {
      const deps = makeDeps();
      const block = createBlockFromTextAtom({ content: 'plain' }, deps);

      expect(block.type).toBe('paragraph');
    });

    test('returns null when content is falsy', () => {
      const deps = makeDeps();
      expect(createBlockFromTextAtom({ content: '' }, deps)).toBeNull();
      expect(createBlockFromTextAtom({}, deps)).toBeNull();
    });

    test('returns null when stripped text is empty', () => {
      const deps = makeDeps();
      const block = createBlockFromTextAtom({ content: '   <span></span>  ', tagName: 'p' }, deps);
      expect(block).toBeNull();
      expect(deps.richTextChunkBuilder).not.toHaveBeenCalled();
    });
  });

  describe('createBlockFromImageAtom', () => {
    test('uses atom.url when present', () => {
      const deps = makeDeps();
      const block = createBlockFromImageAtom(
        { url: 'https://cdn.example.com/a.jpg', caption: 'cap' },
        deps
      );

      expect(block).toEqual({
        object: 'block',
        type: 'image',
        image: {
          type: 'external',
          external: { url: 'https://cdn.example.com/a.jpg' },
          caption: [{ type: 'text', text: { content: 'cap' } }],
        },
      });
    });

    test.each([['resized'], ['original'], ['lightbox']])(
      'falls back to atom.size.%s.url',
      sizeKey => {
        const deps = makeDeps();
        const block = createBlockFromImageAtom(
          { size: { [sizeKey]: { url: `https://cdn.example.com/${sizeKey}.jpg` } } },
          deps
        );
        expect(block.image.external.url).toBe(`https://cdn.example.com/${sizeKey}.jpg`);
      }
    );

    test('returns null and logs structured debug when no image URL is found', () => {
      const deps = makeDeps();
      const atom = { tagName: 'figure', size: {} };

      const block = createBlockFromImageAtom(atom, deps);

      expect(block).toBeNull();
      expect(Logger.debug).toHaveBeenCalledTimes(1);
      const [, ctx] = Logger.debug.mock.calls[0];
      expect(ctx).toEqual(
        expect.objectContaining({
          action: 'StoryAtomsConverter.createBlockFromImageAtom',
          result: 'missing_image_url',
          atomKeys: expect.arrayContaining(['tagName', 'size']),
          hasSize: false,
        })
      );
    });

    test('hasSize is true when atom.size has at least one key', () => {
      const deps = makeDeps();
      createBlockFromImageAtom({ size: { resized: {} } }, deps);
      const [, ctx] = Logger.debug.mock.calls[0];
      expect(ctx.hasSize).toBe(true);
    });
  });

  describe('convertStoryAtoms', () => {
    test('returns [] when atoms is not an array', () => {
      const deps = makeDeps();
      expect(convertStoryAtoms(null, deps)).toEqual([]);
      expect(convertStoryAtoms(undefined, deps)).toEqual([]);
      expect(convertStoryAtoms({}, deps)).toEqual([]);
    });

    test('skips unknown atom types and falsy entries', () => {
      const deps = makeDeps();
      const result = convertStoryAtoms(
        [
          null,
          'string-atom',
          { type: 'unknown', content: 'x' },
          { type: 'text', content: '<p>kept</p>', tagName: 'p' },
        ],
        deps
      );
      expect(result).toHaveLength(1);
      expect(result[0].type).toBe('paragraph');
    });

    test('routes text and image atoms to their builders in order', () => {
      const deps = makeDeps();
      const result = convertStoryAtoms(
        [
          { type: 'text', content: '<p>hi</p>', tagName: 'h2' },
          { type: 'image', url: 'https://cdn.example.com/x.jpg', caption: 'c' },
        ],
        deps
      );
      expect(result.map(b => b.type)).toEqual(['heading_2', 'image']);
    });

    test.each([
      ['unknown', 'unknown'],
      ['prototype', '__proto__'],
      ['constructor', 'constructor'],
      ['toString', 'toString'],
      ['hasOwnProperty', 'hasOwnProperty'],
      ['missing', undefined],
      ['null', null],
      ['number', 1],
      ['boolean', true],
      ['array', ['text']],
      ['object', {}],
    ])('skips %s atom type without invoking builders', (_label, type) => {
      const deps = makeDeps();

      expect(convertStoryAtoms([{ type, content: '應跳過的內容' }], deps)).toEqual([]);
      expect(deps.stripHtml).not.toHaveBeenCalled();
      expect(deps.richTextChunkBuilder).not.toHaveBeenCalled();
    });

    test('keeps valid text and image blocks around an invalid atom', () => {
      const deps = makeDeps();
      const result = convertStoryAtoms(
        [
          { type: 'text', content: '<p>保留文字</p>' },
          { type: '__proto__', content: '應跳過的內容' },
          { type: 'image', url: 'https://example.com/image.jpg', caption: '圖片說明' },
        ],
        deps
      );

      expect(result).toEqual([
        {
          object: 'block',
          type: 'paragraph',
          paragraph: { rich_text: [{ type: 'text', text: { content: '保留文字' } }] },
        },
        {
          object: 'block',
          type: 'image',
          image: {
            type: 'external',
            external: { url: 'https://example.com/image.jpg' },
            caption: [{ type: 'text', text: { content: '圖片說明' } }],
          },
        },
      ]);
      expect(deps.stripHtml.mock.calls).toEqual([['<p>保留文字</p>']]);
      expect(deps.richTextChunkBuilder.mock.calls).toEqual([['保留文字'], ['圖片說明']]);
    });

    test('rejects an object type without coercing it to a builder key', () => {
      const deps = makeDeps();
      const toString = jest.fn(() => 'text');

      expect(convertStoryAtoms([{ type: { toString }, content: '應跳過的內容' }], deps)).toEqual(
        []
      );
      expect(toString).not.toHaveBeenCalled();
      expect(deps.stripHtml).not.toHaveBeenCalled();
      expect(deps.richTextChunkBuilder).not.toHaveBeenCalled();
    });
  });
});
