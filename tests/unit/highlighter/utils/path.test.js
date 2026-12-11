/**
 * @jest-environment jsdom
 */

import { jest } from '@jest/globals';

import {
  getNodePath,
  parsePathFromString,
  getNodeByPath,
  isValidPathString,
  resolveElementNode,
  resolveTextNode,
} from '../../../../scripts/highlighter/utils/path.js';

describe('utils/path', () => {
  beforeEach(() => {
    // 清除 body 內容
    document.body.innerHTML = '';
  });

  describe('getNodePath', () => {
    test('should return empty string for document.body', () => {
      expect(getNodePath(document.body)).toBe('');
    });

    test('should return path for element node', () => {
      const div = document.createElement('div');
      document.body.append(div);

      const path = getNodePath(div);
      expect(path).toBe('div[0]');
    });

    test('should return path for nested elements', () => {
      const div = document.createElement('div');
      const paragraph = document.createElement('p');
      div.append(paragraph);
      document.body.append(div);

      const path = getNodePath(paragraph);
      expect(path).toBe('div[0]/p[0]');
    });

    test('should return path for text node', () => {
      const div = document.createElement('div');
      div.textContent = 'Hello';
      document.body.append(div);

      const textNode = div.firstChild;
      const path = getNodePath(textNode);
      expect(path).toBe('div[0]/text[0]');
    });

    test('should handle multiple siblings', () => {
      document.body.innerHTML = '<div></div><div></div><div></div>';
      const thirdDiv = document.body.children[2];

      const path = getNodePath(thirdDiv);
      expect(path).toBe('div[2]');
    });

    test('should return path for custom element with hyphen', () => {
      const el = document.createElement('my-widget');
      document.body.append(el);

      const path = getNodePath(el);
      expect(path).toBe('my-widget[0]');
    });

    test('should stop path building for unsupported node types', () => {
      const div = document.createElement('div');
      const comment = document.createComment('metadata');
      div.append(comment);
      document.body.append(div);

      const path = getNodePath(comment);
      expect(path).toBe('');
    });

    test('should stop path building when an element is missing from its parent children', () => {
      const parent = document.createElement('div');
      const child = document.createElement('span');
      parent.append(child);
      document.body.append(parent);

      Object.defineProperty(parent, 'children', {
        value: [],
        configurable: true,
      });

      const path = getNodePath(child);
      expect(path).toBe('');
    });

    test('should stop path building when a text node is missing from its parent childNodes', () => {
      const parent = document.createElement('div');
      const textNode = document.createTextNode('Hello');
      parent.append(textNode);
      document.body.append(parent);

      Object.defineProperty(parent, 'childNodes', {
        value: [],
        configurable: true,
      });

      const path = getNodePath(textNode);
      expect(path).toBe('');
    });
  });

  describe('parsePathFromString', () => {
    test('should parse simple element path', () => {
      const result = parsePathFromString('div[0]');
      expect(result).toEqual([{ type: 'element', tag: 'div', index: 0 }]);
    });

    test('should parse nested path', () => {
      const result = parsePathFromString('div[0]/p[2]/text[0]');
      expect(result).toEqual([
        { type: 'element', tag: 'div', index: 0 },
        { type: 'element', tag: 'p', index: 2 },
        { type: 'text', index: 0 },
      ]);
    });

    test('should return empty array for empty string', () => {
      expect(parsePathFromString('')).toEqual([]);
      expect(parsePathFromString('  ')).toEqual([]);
    });

    test('should return null for invalid format', () => {
      expect(parsePathFromString('invalid')).toBeNull();
      expect(parsePathFromString('div')).toBeNull();
      expect(parsePathFromString('div[]')).toBeNull();
    });

    test('should return null for non-string input', () => {
      expect(parsePathFromString(null)).toBeNull();
      expect(parsePathFromString()).toBeNull();
      expect(parsePathFromString(123)).toBeNull();
    });

    test('should parse path with hyphenated custom element', () => {
      const result = parsePathFromString('my-widget[0]/custom-el[1]');
      expect(result).toEqual([
        { type: 'element', tag: 'my-widget', index: 0 },
        { type: 'element', tag: 'custom-el', index: 1 },
      ]);
    });
  });

  describe('getNodeByPath', () => {
    test('should return document.body for empty array', () => {
      expect(getNodeByPath([])).toBe(document.body);
    });

    test('should return document.body for empty string', () => {
      expect(getNodeByPath('')).toBe(document.body);
    });

    test('should get element by path array', () => {
      const div = document.createElement('div');
      document.body.append(div);

      const path = [{ type: 'element', tag: 'div', index: 0 }];
      const node = getNodeByPath(path);

      expect(node).toBe(div);
    });

    test('should get element by path string', () => {
      const div = document.createElement('div');
      document.body.append(div);

      const node = getNodeByPath('div[0]');
      expect(node).toBe(div);
    });

    test('should get nested element', () => {
      const div = document.createElement('div');
      const paragraph = document.createElement('p');
      div.append(paragraph);
      document.body.append(div);

      const node = getNodeByPath('div[0]/p[0]');
      expect(node).toBe(paragraph);
    });

    test('should get text node', () => {
      const div = document.createElement('div');
      div.textContent = 'Hello';
      document.body.append(div);

      const node = getNodeByPath('div[0]/text[0]');
      expect(node).toBe(div.firstChild);
      expect(node.nodeType).toBe(Node.TEXT_NODE);
    });

    test('should return null for invalid path', () => {
      expect(getNodeByPath('div[999]')).toBeNull();
    });

    test('should return null for malformed path string', () => {
      expect(getNodeByPath('invalid')).toBeNull();
    });

    test('should use fuzzy matching when exact index not found', () => {
      document.body.innerHTML = '<div><p>First</p></div>';

      // 請求 p[5]（不存在），但會找到第一個 p 元素
      const path = [
        { type: 'element', tag: 'div', index: 0 },
        { type: 'element', tag: 'p', index: 5 },
      ];

      const node = getNodeByPath(path);
      expect(node).not.toBeNull();
      expect(node.tagName.toLowerCase()).toBe('p');
    });

    test('should return null for unknown path step type', () => {
      const node = getNodeByPath([{ type: 'comment', index: 0 }]);

      expect(node).toBeNull();
    });

    test.each([
      ['prototype', '__proto__'],
      ['constructor', 'constructor'],
      ['toString', 'toString'],
      ['hasOwnProperty', 'hasOwnProperty'],
      ['missing', undefined],
      ['null', null],
      ['number', 1],
      ['boolean', true],
      ['array', ['element']],
      ['object', {}],
    ])('returns null for %s step types at any path position', (_label, type) => {
      const div = document.createElement('div');
      document.body.append(div);
      const invalidStep = { type, tag: 'div', index: 0 };

      expect(getNodeByPath([invalidStep])).toBeNull();
      expect(getNodeByPath([{ type: 'element', tag: 'div', index: 0 }, invalidStep])).toBeNull();
    });

    test.each([null, undefined])('returns null for a missing step (%s)', step => {
      expect(getNodeByPath([step])).toBeNull();
    });

    test('does not coerce an object step type to a resolver key', () => {
      const div = document.createElement('div');
      document.body.append(div);
      const toString = jest.fn(() => 'element');

      expect(getNodeByPath([{ type: { toString }, tag: 'div', index: 0 }])).toBeNull();
      expect(toString).not.toHaveBeenCalled();
    });

    test('resolves a valid element and text path to the original text node', () => {
      const div = document.createElement('div');
      const text = document.createTextNode('保留標註文字');
      div.append(text);
      document.body.append(div);

      expect(
        getNodeByPath([
          { type: 'element', tag: 'div', index: 0 },
          { type: 'text', index: 0 },
        ])
      ).toBe(text);
    });

    test('should return null for unsupported path input objects', () => {
      expect(() => getNodeByPath({})).not.toThrow();
      expect(getNodeByPath({})).toBeNull();
    });
  });

  describe('resolveElementNode', () => {
    test('should return child element at given index', () => {
      document.body.innerHTML = '<div><p></p><span></span></div>';
      const div = document.body.firstElementChild;
      const span = div.children[1];

      const result = resolveElementNode(div, { type: 'element', tag: 'span', index: 1 });
      expect(result).toBe(span);
    });

    test('should return null when children is missing', () => {
      const textNode = document.createTextNode('hello');
      const result = resolveElementNode(textNode, { type: 'element', tag: 'p', index: 0 });
      expect(result).toBeNull();
    });

    test('should return null when current is null', () => {
      const result = resolveElementNode(null, { type: 'element', tag: 'p', index: 0 });
      expect(result).toBeNull();
    });

    test('should fuzzy match by tag when index is out of range', () => {
      document.body.innerHTML = '<div><p>First</p></div>';
      const div = document.body.firstElementChild;

      const result = resolveElementNode(div, { type: 'element', tag: 'p', index: 99 });
      expect(result).not.toBeNull();
      expect(result.tagName.toLowerCase()).toBe('p');
    });

    test('should return null when index is out of range and no matching tag', () => {
      document.body.innerHTML = '<div><p>First</p></div>';
      const div = document.body.firstElementChild;

      const result = resolveElementNode(div, { type: 'element', tag: 'span', index: 99 });
      expect(result).toBeNull();
    });

    test('should fuzzy match when index is in range but tag does not match', () => {
      document.body.innerHTML = '<div><span>Wrong</span><p>Right</p></div>';
      const div = document.body.firstElementChild;

      // index 0 是 span，但 step.tag 是 'p' → 不匹配，fallback 到模糊匹配找到 <p>
      const result = resolveElementNode(div, { type: 'element', tag: 'p', index: 0 });
      expect(result).not.toBeNull();
      expect(result.tagName.toLowerCase()).toBe('p');
      expect(result.textContent).toBe('Right');
    });

    test('should return null for negative element index', () => {
      document.body.innerHTML = '<div><p>First</p></div>';
      const div = document.body.firstElementChild;

      const result = resolveElementNode(div, { type: 'element', tag: 'p', index: -1 });

      expect(result).toBeNull();
    });

    test('should return null for non-integer element index', () => {
      document.body.innerHTML = '<div><p>First</p></div>';
      const div = document.body.firstElementChild;

      const result = resolveElementNode(div, { type: 'element', tag: 'p', index: 0.5 });

      expect(result).toBeNull();
    });

    test('should skip missing children while fuzzy matching by tag', () => {
      const paragraph = document.createElement('p');
      const current = { children: [null, paragraph] };

      const result = resolveElementNode(current, { type: 'element', tag: 'p', index: 0 });

      expect(result).toBe(paragraph);
    });
  });

  describe('resolveTextNode', () => {
    test('should return text node at given index', () => {
      const div = document.createElement('div');
      div.append(document.createTextNode('hello'));
      div.append(document.createTextNode('world'));
      document.body.append(div);

      const result = resolveTextNode(div, { type: 'text', index: 1 });
      expect(result).not.toBeNull();
      expect(result.nodeType).toBe(Node.TEXT_NODE);
      expect(result.textContent).toBe('world');
    });

    test('should return null when childNodes is missing', () => {
      const result = resolveTextNode(null, { type: 'text', index: 0 });
      expect(result).toBeNull();
    });

    test('should return null when index is out of range', () => {
      const div = document.createElement('div');
      div.append(document.createTextNode('only'));
      document.body.append(div);

      const result = resolveTextNode(div, { type: 'text', index: 5 });
      expect(result).toBeNull();
    });

    test('should return null when index is negative', () => {
      const div = document.createElement('div');
      div.append(document.createTextNode('text'));
      document.body.append(div);

      const result = resolveTextNode(div, { type: 'text', index: -1 });
      expect(result).toBeNull();
    });

    test('should skip non-text childNodes', () => {
      const div = document.createElement('div');
      div.innerHTML = 'before<span>el</span>after';
      document.body.append(div);

      // 只有文字節點，index 0 = 'before', index 1 = 'after'
      const result = resolveTextNode(div, { type: 'text', index: 1 });
      expect(result).not.toBeNull();
      expect(result.textContent).toBe('after');
    });
  });

  describe('isValidPathString', () => {
    test('should return true for valid paths', () => {
      expect(isValidPathString('div[0]')).toBe(true);
      expect(isValidPathString('div[0]/p[2]/text[0]')).toBe(true);
      expect(isValidPathString('text[0]')).toBe(true);
    });

    test('should return true for empty string', () => {
      expect(isValidPathString('')).toBe(true);
      expect(isValidPathString('  ')).toBe(true);
    });

    test('should return false for invalid formats', () => {
      expect(isValidPathString('div')).toBe(false);
      expect(isValidPathString('div[]')).toBe(false);
      expect(isValidPathString('div[abc]')).toBe(false);
      expect(isValidPathString('invalid')).toBe(false);
    });

    test('should return false for non-string types', () => {
      expect(isValidPathString(null)).toBe(false);
      expect(isValidPathString()).toBe(false);
      expect(isValidPathString(123)).toBe(false);
      expect(isValidPathString({})).toBe(false);
    });

    test('should return true for hyphenated custom element paths', () => {
      expect(isValidPathString('my-widget[0]')).toBe(true);
      expect(isValidPathString('my-widget[0]/custom-el[1]')).toBe(true);
    });
  });

  describe('round-trip conversion', () => {
    test('should maintain path integrity through conversion', () => {
      const div = document.createElement('div');
      const paragraph = document.createElement('p');
      paragraph.textContent = 'Test';
      div.append(paragraph);
      document.body.append(div);

      const textNode = paragraph.firstChild;
      const path = getNodePath(textNode);
      const retrievedNode = getNodeByPath(path);

      expect(retrievedNode).toBe(textNode);
    });

    test('should handle complex nested structure', () => {
      document.body.innerHTML = `
                <div>
                    <div>
                        <p>First</p>
                        <p>Second</p>
                    </div>
                </div>
            `;

      const secondP = document.body.querySelector('div > div > p:nth-child(2)');
      const path = getNodePath(secondP);
      const retrievedNode = getNodeByPath(path);

      expect(retrievedNode).toBe(secondP);
      expect(retrievedNode.textContent).toBe('Second');
    });

    test('should round-trip a custom element with hyphen', () => {
      const el = document.createElement('my-widget');
      document.body.append(el);

      const path = getNodePath(el);
      const retrievedNode = getNodeByPath(path);

      expect(retrievedNode).toBe(el);
    });
  });
});
