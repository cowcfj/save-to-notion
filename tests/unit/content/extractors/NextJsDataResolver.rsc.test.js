/**
 * @vitest-environment jsdom
 */

import { vi } from 'vitest';
import * as NextJsDataResolver from '../../../../scripts/content/extractors/NextJsDataResolver.js';
import { NEXTJS_CONFIG } from '../../../../scripts/config/shared/content.js';
import Logger from '../../../../scripts/utils/Logger.js';
import yahooBodyBlocksFixture from '../../../fixtures/json/nextjs-rsc-yahoo-body-blocks.json';

describe('NextJsDataResolver candidate search modes', () => {
  it.each([true, false, undefined])(
    '保留前方摘要優先序，earlyStop=%s 時只讀取模式所需的候選',
    earlyStop => {
      const data = JSON.parse(
        '{"props":{"pageProps":{"pageData":{"content":"文章摘要"},"article":{"blocks":[1,2,3]}}}}'
      );
      const reads = [];
      data.props.pageProps = new Proxy(data.props.pageProps, {
        get(target, key) {
          reads.push(key);
          return target[key];
        },
      });

      expect(NextJsDataResolver.findArticleData(data, { earlyStop })).toEqual({
        content: '文章摘要',
      });
      expect(reads).toEqual(
        earlyStop ? ['pageData'] : ['pageData', 'article', 'post', 'content', 'data']
      );
    }
  );

  it.each([true, false, undefined])(
    '跳過不合格前方候選，earlyStop=%s 時命中後方文章才停止',
    earlyStop => {
      const data = JSON.parse(
        '{"props":{"pageProps":{"pageData":{"title":"只有標題"},"article":{"blocks":[1,2,3]}}}}'
      );
      const reads = [];
      data.props.pageProps = new Proxy(data.props.pageProps, {
        get(target, key) {
          reads.push(key);
          return target[key];
        },
      });

      expect(NextJsDataResolver.findArticleData(data, { earlyStop })).toEqual({
        blocks: [1, 2, 3],
      });
      expect(reads).toEqual(
        earlyStop ? ['pageData', 'article'] : ['pageData', 'article', 'post', 'content', 'data']
      );
    }
  );

  it.each([false, undefined])('完整模式保留後方 getter mutation，earlyStop=%s', earlyStop => {
    const first = { title: '前方文章' };
    const later = { blocks: [4, 5, 6] };
    const data = {
      props: {
        pageProps: {
          pageData: first,
          get article() {
            first.blocks = [1, 2, 3];
            return later;
          },
        },
      },
    };

    expect(NextJsDataResolver.findArticleData(data, { earlyStop })).toBe(first);
    expect(first.blocks).toEqual([1, 2, 3]);
  });

  it.each([false, undefined])('完整模式保留後方 path getter exception，earlyStop=%s', earlyStop => {
    const error = new Error('後方候選讀取失敗');
    const data = {
      props: {
        pageProps: {
          pageData: { blocks: [] },
          get article() {
            throw error;
          },
        },
      },
    };

    expect(() => NextJsDataResolver.findArticleData(data, { earlyStop })).toThrow(error);
  });

  it.each([true, false])(
    '保留 fragments 優先序並依模式跳過後方 target，earlyStop=%s',
    earlyStop => {
      const first = { content: '第一段摘要' };
      const reads = [];
      const laterFragment = new Proxy(
        { props: { pageProps: { pageData: { blocks: [1, 2, 3] } } } },
        {
          get(target, key) {
            reads.push(key);
            return target[key];
          },
        }
      );
      const data = {
        appRouterFragments: [null, '略過字串', { initialArticle: first }, laterFragment],
        props: { pageProps: { pageData: { content: '外層文章' } } },
      };

      expect(NextJsDataResolver.findArticleData(data, { earlyStop })).toBe(first);
      expect(reads).toHaveLength(earlyStop ? 0 : 14);
    }
  );

  it.each([true, false])('所有 fragments 不合格時仍搜尋外層 data，earlyStop=%s', earlyStop => {
    const data = {
      appRouterFragments: [null, {}, { initialArticle: { title: '只有標題' } }],
      initialArticle: { content: '外層正文' },
    };

    expect(NextJsDataResolver.findArticleData(data, { earlyStop })).toBe(data.initialArticle);
  });

  it.each([true, false])('前方 fragment 不合格時繼續搜尋後方 fragment，earlyStop=%s', earlyStop => {
    const article = { body: '後方 fragment 正文' };
    const data = {
      appRouterFragments: [
        { initialArticle: { title: '只有標題' } },
        { props: { pageProps: { article } } },
      ],
      initialArticle: { content: '外層正文' },
    };

    expect(NextJsDataResolver.findArticleData(data, { earlyStop })).toBe(article);
  });

  it('預設完整模式會讀取後方 target getter 並傳遞例外', () => {
    const error = new Error('後方 fragment 讀取失敗');
    const data = {
      appRouterFragments: [
        { initialArticle: { blocks: [] } },
        {
          get props() {
            throw error;
          },
        },
      ],
    };

    expect(() => NextJsDataResolver.findArticleData(data)).toThrow(error);
  });

  it.each([true, false])('已知路徑均失敗時保留 heuristic fallback，earlyStop=%s', earlyStop => {
    const article = { title: '巢狀文章', blocks: [1, 2, 3] };

    expect(NextJsDataResolver.findArticleData({ nested: { article } }, { earlyStop })).toBe(
      article
    );
  });

  it.each([
    { blocks: [] },
    { content: { model: { blocks: [] } } },
    { content: '' },
    { body: '' },
    { markup: '' },
    { storyAtoms: [] },
  ])('兩種模式均保留原有內容判準：%j', first => {
    const data = { props: { pageProps: { pageData: first, article: { blocks: [1, 2, 3] } } } };

    expect(NextJsDataResolver.findArticleData(data, { earlyStop: true })).toBe(first);
    expect(NextJsDataResolver.findArticleData(data)).toBe(first);
  });

  it.each([null, undefined, {}])('無候選時 early-stop 仍回傳 null：%j', data => {
    expect(NextJsDataResolver.findArticleData(data, { earlyStop: true })).toBeNull();
  });

  it('options 為 null 時保留預設完整搜尋模式', () => {
    const article = { blocks: [1, 2, 3] };
    const data = { props: { pageProps: { pageData: article } } };

    expect(NextJsDataResolver.findArticleData(data, null)).toBe(article);
  });
});

describe('NextJsDataResolver Yahoo bodyBlocks candidates', () => {
  const buildAppRouterFragments = () => {
    const rscItems = Array.from({ length: 21 }, (_, index) => ({ noise: index }));
    rscItems[0] = {
      module: {
        article: {
          data: {
            bodyBlocks: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'MODULE_DECOY_SENTINEL one.' }],
              },
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'MODULE_DECOY_SENTINEL two.' }],
              },
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'MODULE_DECOY_SENTINEL three.' }],
              },
            ],
          },
        },
      },
    };
    rscItems[20] = {
      children: [null, null, null, yahooBodyBlocksFixture.articleData],
    };
    const fragment = {
      _rscItems: rscItems,
      ...yahooBodyBlocksFixture.recommendationData,
    };
    const scriptContent = `self.__next_f.push(${JSON.stringify([
      1,
      `1:${JSON.stringify(fragment)}\n`,
    ])})`;
    return NextJsDataResolver.parseAppRouterScript(scriptContent);
  };

  it.each([true, false])('finds nested Yahoo article data with earlyStop=%s', earlyStop => {
    const appRouterFragments = buildAppRouterFragments();

    const result = NextJsDataResolver.findArticleData({ appRouterFragments }, { earlyStop });

    expect(result).toEqual(
      expect.objectContaining({
        contentMeta: { title: 'Yahoo bodyBlocks fixture' },
        bodyBlocks: expect.any(Array),
      })
    );
    expect(result.bodyBlocks).toHaveLength(4);
    expect(JSON.stringify(result.bodyBlocks)).not.toContain('RECOMMENDATION_ONLY_SENTINEL');
    expect(JSON.stringify(result.bodyBlocks)).not.toContain('MODULE_DECOY_SENTINEL');
  });

  it('does not search beyond the Yahoo bodyBlocks depth limit', () => {
    let nested = {
      pageData: {
        pageState: {
          article: {
            data: {
              bodyBlocks:
                yahooBodyBlocksFixture.articleData.pageData.pageState.article.data.bodyBlocks,
            },
          },
        },
      },
    };
    for (let depth = 0; depth < 7; depth += 1) {
      nested = { nested };
    }

    expect(
      NextJsDataResolver.findArticleData({ appRouterFragments: [nested] }, { earlyStop: true })
    ).toBeNull();
  });

  it('finds a valid Yahoo bodyBlocks owner at the depth limit', () => {
    let nested = {
      pageData: {
        pageState: {
          article: {
            data: {
              bodyBlocks:
                yahooBodyBlocksFixture.articleData.pageData.pageState.article.data.bodyBlocks,
            },
          },
        },
      },
    };
    for (let depth = 0; depth < 6; depth += 1) {
      nested = { nested };
    }

    expect(NextJsDataResolver.findArticleData({ appRouterFragments: [nested] })).toEqual(
      expect.objectContaining({
        bodyBlocks: expect.any(Array),
      })
    );
  });

  it('does not search excluded recommendation subtrees', () => {
    const data = {
      appRouterFragments: [
        {
          recommendedContentsResp: {
            pageData: {
              pageState: {
                article: {
                  data: yahooBodyBlocksFixture.articleData.pageData.pageState.article.data,
                },
              },
            },
          },
        },
      ],
    };

    expect(NextJsDataResolver.findArticleData(data, { earlyStop: true })).toBeNull();
  });

  it('does not recurse indefinitely through cyclic RSC objects', () => {
    const cyclic = {};
    cyclic.self = cyclic;

    expect(NextJsDataResolver.findArticleData({ appRouterFragments: [cyclic] })).toBeNull();
  });

  it('ignores bodyBlocks on generic known candidate paths', () => {
    const decoyKnownPath = {
      props: {
        pageProps: {
          pageData: {
            bodyBlocks: [
              { type: 'paragraph', content: [{ type: 'text', text: 'KNOWN_PATH_DECOY one.' }] },
              { type: 'paragraph', content: [{ type: 'text', text: 'KNOWN_PATH_DECOY two.' }] },
              { type: 'paragraph', content: [{ type: 'text', text: 'KNOWN_PATH_DECOY three.' }] },
            ],
          },
        },
      },
    };

    expect(
      NextJsDataResolver.findArticleData(
        { appRouterFragments: [decoyKnownPath, yahooBodyBlocksFixture.articleData] },
        { earlyStop: true }
      )
    ).toBe(yahooBodyBlocksFixture.articleData.pageData.pageState.article.data);
  });

  it('prefers scoped Yahoo article data before an earlier generic heuristic decoy', () => {
    const heuristicDecoy = {
      widget: {
        title: 'Heuristic decoy',
        paragraphs: ['Decoy paragraph'],
      },
    };

    expect(
      NextJsDataResolver.findArticleData({
        appRouterFragments: [heuristicDecoy, yahooBodyBlocksFixture.articleData],
      })
    ).toBe(yahooBodyBlocksFixture.articleData.pageData.pageState.article.data);
  });

  it('prefers a complete Yahoo bodyBlocks candidate over an earlier short candidate', () => {
    const shortCandidate = {
      pageData: {
        pageState: {
          article: {
            data: {
              bodyBlocks:
                yahooBodyBlocksFixture.articleData.pageData.pageState.article.data.bodyBlocks.slice(
                  0,
                  1
                ),
            },
          },
        },
      },
    };
    const fullCandidate = yahooBodyBlocksFixture.articleData;

    expect(
      NextJsDataResolver.findArticleData({
        appRouterFragments: [shortCandidate, fullCandidate],
      })
    ).toBe(fullCandidate.pageData.pageState.article.data);
  });

  it.each([
    ['empty array', []],
    ['malformed entries', [null, 'bad-block', {}]],
    ['unsupported block types', [{ type: 'recommendation', text: 'Not article content' }]],
  ])('does not recognize %s as article content', (_label, bodyBlocks) => {
    const fragment = {
      pageData: { pageState: { article: { data: { bodyBlocks } } } },
    };
    const data = { appRouterFragments: [fragment] };

    expect(NextJsDataResolver.findArticleData(data, { earlyStop: true })).toBeNull();
    expect(NextJsDataResolver.findArticleData(data)).toBeNull();
  });
});

describe('NextJsDataResolver getPagesRouterData logging', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(Logger, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('logs structured context when __NEXT_DATA__ is empty or too large', () => {
    document.body.innerHTML = `<script id="__NEXT_DATA__">${'a'.repeat(
      NEXTJS_CONFIG.MAX_JSON_SIZE + 1
    )}</script>`;

    expect(NextJsDataResolver.getPagesRouterData(document)).toBeNull();

    expect(Logger.warn).toHaveBeenCalledWith('Next.js 數據過大或為空', {
      action: 'getPagesRouterData',
      result: 'failed',
      length: NEXTJS_CONFIG.MAX_JSON_SIZE + 1,
    });
  });

  it('logs structured context when __NEXT_DATA__ JSON parsing fails', () => {
    document.body.innerHTML = '<script id="__NEXT_DATA__">{"broken"</script>';

    expect(NextJsDataResolver.getPagesRouterData(document)).toBeNull();

    expect(Logger.warn).toHaveBeenCalledWith('解析 __NEXT_DATA__ 失敗', {
      action: 'getPagesRouterData',
      result: 'failed',
      error: expect.any(String),
    });
  });
});

describe('NextJsDataResolver RSC Payload Parsing Helpers', () => {
  describe('_extractRscDataObject', () => {
    it('should return null for non-array input', () => {
      expect(NextJsDataResolver.extractRscDataObject(null)).toBeNull();
      expect(NextJsDataResolver.extractRscDataObject({})).toBeNull();
      expect(NextJsDataResolver.extractRscDataObject('not an array')).toBeNull();
    });

    it('should fallback to search loop and find object when array length is less than 4', () => {
      const input = [{ target: 'found' }];
      expect(NextJsDataResolver.extractRscDataObject(input)).toEqual({ target: 'found' });
    });

    it('should return index 3 item when length >= 4 and index 3 is a plain object', () => {
      const input = ['$', '$L2a', null, { pageData: { atoms: [] } }];
      expect(NextJsDataResolver.extractRscDataObject(input)).toEqual({
        pageData: { atoms: [] },
      });
    });

    it('should fallback to search loop when index 3 is null', () => {
      const input = ['$', '$L2a', null, null, { pageData: { atoms: [] } }];
      expect(NextJsDataResolver.extractRscDataObject(input)).toEqual({
        pageData: { atoms: [] },
      });
    });

    it('should return the first non-null plain object found in the array', () => {
      const input = [null, 'string', { target: 'found' }, null, { second: 'ignored' }];
      expect(NextJsDataResolver.extractRscDataObject(input)).toEqual({ target: 'found' });
    });

    it('should return null if no plain object is found', () => {
      const input = [null, 'string', 123, true];
      expect(NextJsDataResolver.extractRscDataObject(input)).toBeNull();
    });

    it('should skip nested arrays during fallback search', () => {
      const input = [null, ['nested-array'], { target: 'found' }];
      expect(NextJsDataResolver.extractRscDataObject(input)).toEqual({ target: 'found' });
    });
  });

  describe('_tryParseRscLine', () => {
    it('should return null when no colon is present', () => {
      expect(NextJsDataResolver.tryParseRscLine('no colon here')).toBeNull();
    });

    it('should return null when payload does not start with { or [', () => {
      expect(NextJsDataResolver.tryParseRscLine('1:invalid')).toBeNull();
    });

    it('should return inner object when payload is a valid RSC wrapper', () => {
      const line = '4:["$", "$L2a", null, {"pageData": {"atoms": []}}]';
      expect(NextJsDataResolver.tryParseRscLine(line)).toEqual({ pageData: { atoms: [] } });
    });

    it('should return the parsed object or array when it is not a classic RSC wrapper', () => {
      const line = '4:[1, 2, 3]';
      expect(NextJsDataResolver.tryParseRscLine(line)).toEqual([1, 2, 3]);

      const lineWithObj = '4:[1, 2, {"target":"found"}]';
      expect(NextJsDataResolver.tryParseRscLine(lineWithObj)).toEqual({ target: 'found' });
    });

    it('should return the parsed object when payload is a simple plain object JSON', () => {
      const line = '3:{"someNoise": true}';
      expect(NextJsDataResolver.tryParseRscLine(line)).toEqual({ someNoise: true });
    });

    it('should return null on malformed JSON instead of throwing error', () => {
      const line = '3:{"malformed"';
      expect(NextJsDataResolver.tryParseRscLine(line)).toBeNull();
    });
  });

  describe('_fallbackParseRsc', () => {
    it('should return null when chunk has no colon', () => {
      expect(NextJsDataResolver.fallbackParseRsc('no colon')).toBeNull();
    });

    it('should return null on JSON parse failure', () => {
      expect(NextJsDataResolver.fallbackParseRsc('1:{"bad"')).toBeNull();
    });

    it('should return inner object of a single-line RSC wrapper', () => {
      const chunk = '4:["$", "$L2a", null, {"key": "val"}]';
      expect(NextJsDataResolver.fallbackParseRsc(chunk)).toEqual({ key: 'val' });
    });

    it('should return parsed object when chunk is plain object', () => {
      const chunk = '3:{"key": "val"}';
      expect(NextJsDataResolver.fallbackParseRsc(chunk)).toEqual({ key: 'val' });
    });

    it('should return parsed object if _extractRscDataObject returns null but parsed is an object', () => {
      const chunk = '1:{"foo": "bar"}';
      expect(NextJsDataResolver.fallbackParseRsc(chunk)).toEqual({ foo: 'bar' });
    });
  });

  describe('_parseMultiLineRsc', () => {
    it('should return empty array for empty string', () => {
      expect(NextJsDataResolver.parseMultiLineRsc('')).toEqual([]);
    });

    it('should parse single line rsc', () => {
      const input = '3:{"someNoise":true}';
      expect(NextJsDataResolver.parseMultiLineRsc(input)).toEqual([{ someNoise: true }]);
    });

    it('should filter out unparsable lines', () => {
      const input = '3:{"someNoise":true}\n5:bad-line\n4:{"valid":true}';
      expect(NextJsDataResolver.parseMultiLineRsc(input)).toEqual([
        { someNoise: true },
        { valid: true },
      ]);
    });

    it('should return empty array when all lines are unparsable', () => {
      const input = 'bad-line\nanother-bad';
      expect(NextJsDataResolver.parseMultiLineRsc(input)).toEqual([]);
    });
  });

  describe('_parseAppRouterScript', () => {
    it('should return empty array for script content without push calls', () => {
      expect(NextJsDataResolver.parseAppRouterScript('')).toEqual([]);
      expect(NextJsDataResolver.parseAppRouterScript('console.log("hello")')).toEqual([]);
    });

    it('should parse script with single push call', () => {
      const script = String.raw`self.__next_f.push([1, "3:{\"someNoise\":true}\n"])`;
      expect(NextJsDataResolver.parseAppRouterScript(script)).toEqual([{ someNoise: true }]);
    });

    it('should parse script with multiple push calls', () => {
      const script =
        'self.__next_f.push([1, "1:I[\\"noise\\"]\\n"])\nself.__next_f.push([1, "3:{\\"valid\\":true}\\n"])';
      expect(NextJsDataResolver.parseAppRouterScript(script)).toEqual([
        '1:I["noise"]\n',
        { valid: true },
      ]);
    });

    it('should skip malformed JSON inside push calls', () => {
      const script =
        'self.__next_f.push([1, "3:{\\"valid\\":true}\\n"])\nself.__next_f.push(invalid_json_here)';
      expect(NextJsDataResolver.parseAppRouterScript(script)).toEqual([{ valid: true }]);
    });

    it('should skip pushing when closing parenthesis is missing', () => {
      const script = String.raw`self.__next_f.push([1, "3:{\"valid\":true}\n"`;
      expect(NextJsDataResolver.parseAppRouterScript(script)).toEqual([]);
    });
  });
});
