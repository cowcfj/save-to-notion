/**
 * @jest-environment jsdom
 */

import { jest } from '@jest/globals';
import { registerUiTokenConstantsMock } from '../uiTokenConstantsMock.js';

registerUiTokenConstantsMock(jest, '../../../../../styles/ui-token-constants.js');

let getFloatingRailCSS;
let injectRailStylesIntoShadowRoot;
let UI_TOKENS;

beforeAll(async () => {
  ({ UI_TOKENS } = await import('../../../../../styles/ui-token-constants.js'));
  ({ getFloatingRailCSS, injectRailStylesIntoShadowRoot } =
    await import('../../../../../scripts/highlighter/ui/styles/floatingRailStyles.js'));
});

function normalizeRailCSS(cssString) {
  return cssString.replaceAll(/\s+/g, ' ').trim();
}

function escapeRegExp(value) {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

function extractBlockAt(normalizedCss, blockStartIndex) {
  const openingBraceIndex = normalizedCss.indexOf('{', blockStartIndex);

  if (openingBraceIndex === -1) {
    return '';
  }

  let depth = 0;

  for (let index = openingBraceIndex; index < normalizedCss.length; index += 1) {
    if (normalizedCss[index] === '{') {
      depth += 1;
    } else if (normalizedCss[index] === '}') {
      depth -= 1;
    }

    if (depth === 0) {
      return normalizedCss.slice(blockStartIndex, index + 1);
    }
  }

  return '';
}

function extractRuleBlock(css, selector, startIndex = 0) {
  const normalizedCss = normalizeRailCSS(css);
  const rulePrefix = `${selector} {`;
  const startIndexFound = normalizedCss.indexOf(rulePrefix, startIndex);

  if (startIndexFound === -1) {
    throw new Error(`CSS rule not found for selector: ${selector}`);
  }

  const block = extractBlockAt(normalizedCss, startIndexFound);
  if (!block) {
    throw new Error(`CSS rule block could not be extracted for selector: ${selector}`);
  }

  return { index: startIndexFound, block };
}

function extractMediaBlock(css, mediaQuery) {
  const normalizedCss = normalizeRailCSS(css);
  const mediaPrefix = `@media ${mediaQuery}`;
  const startIndex = normalizedCss.indexOf(mediaPrefix);

  if (startIndex === -1) {
    throw new Error(`CSS media block not found: ${mediaQuery}`);
  }

  const block = extractBlockAt(normalizedCss, startIndex);
  if (!block) {
    throw new Error(`CSS media block could not be extracted: ${mediaQuery}`);
  }

  return { index: startIndex, block };
}

function expectRuleContains(cssBlock, selector, declarationPattern) {
  const { block } = extractRuleBlock(cssBlock, selector);
  if (!declarationPattern.test(block)) {
    throw new Error(
      `Expected CSS rule "${selector}" to contain declaration matching ${declarationPattern}`
    );
  }
}

const EXPECTED_FLOATING_RAIL_CSS_NORMALIZED =
  ':host { --rail-color-text: #1e293b; --rail-color-text-muted: #64748b; --rail-color-white: #ffffff; --rail-color-brand: #F47565; --rail-color-brand-hover: #E66651; --rail-color-icon-on-accent: #FFFFFF; --rail-color-action-save: #0A84FF; --rail-color-action-save-hover: #0070E5; --rail-color-action-manage: #8B5CF6; --rail-color-action-manage-hover: #7C3AED; --rail-color-primary: #2563eb; --rail-color-danger: #ef4444; --rail-error-surface: #fee2e2; --rail-error-text: #991b1b; --rail-error-border: #fecaca; --rail-glow-brand: rgba(244, 117, 101, 0.35); --rail-glow-action-save: rgba(10, 132, 255, 0.35); --rail-glow-action-manage: rgba(139, 92, 246, 0.35); --rail-color-primary-a40: rgba(37, 99, 235, 0.4); --rail-color-primary-a55: rgba(37, 99, 235, 0.55); --rail-ring-white-strong: rgba(255, 255, 255, 0.45); --rail-ring-white-weak: rgba(255, 255, 255, 0.25); --rail-shadow-black-a18: rgba(0, 0, 0, 0.18); --rail-border-white-a60: rgba(255, 255, 255, 0.6); --rail-border-white-a88: rgba(255, 255, 255, 0.88); --rail-surface: rgba(244, 244, 247, 0.82); --rail-border: rgba(0, 0, 0, 0.06); --rail-icon-muted: rgba(31, 33, 38, 0.78); --rail-control-surface: #ffffff; --rail-control-hover: #f1f5f9; --rail-control-outline: #596579; --rail-dot-outline: #596579; --rail-popover-surface: #ffffff; } @media (prefers-color-scheme: dark) { :host { --rail-surface: rgba(22, 24, 30, 0.78); --rail-border: rgba(255, 255, 255, 0.10); --rail-icon-muted: rgba(240, 243, 247, 0.88); --rail-control-surface: #282c34; --rail-control-hover: #363d49; --rail-control-outline: #94a3b8; --rail-dot-outline: #596579; --rail-popover-surface: #22262e; } } :host { all: initial; display: block; position: fixed; top: var(--rail-top, 50%); right: 0; transform: translateY(-50%); z-index: 2147483646; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.5; color: var(--rail-color-text); } :host *, :host *::before, :host *::after { box-sizing: border-box; margin: 0; padding: 0; } :host :where(button) { all: unset; box-sizing: border-box; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; line-height: 1.5; font-family: inherit; font-size: inherit; } .rail-container { position: relative; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 4px; background: var(--rail-surface); border: 1px solid var(--rail-border); border-right: none; border-radius: 12px 0 0 12px; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); transition: opacity 0.2s ease, transform 0.2s ease; } .rail-close-btn { position: absolute; top: -6px; left: -6px; width: 16px; height: 16px; border-radius: 50%; background: var(--rail-color-text); color: var(--rail-color-white); display: flex; align-items: center; justify-content: center; opacity: 0; pointer-events: none; transition: opacity 0.15s ease, transform 0.12s ease; z-index: 1; } .rail-container:hover .rail-close-btn { opacity: 0.7; pointer-events: auto; } .rail-close-btn:hover { opacity: 1 !important; transform: scale(1.15); } .rail-close-btn:focus-visible { opacity: 1 !important; pointer-events: auto; outline: 2px solid var(--rail-color-brand); outline-offset: 1px; } .rail-close-btn > .icon { display: inline-flex; align-items: center; justify-content: center; width: var(--rail-close-icon-size, 12px); height: var(--rail-close-icon-size, 12px); } .rail-close-btn svg { width: 100%; height: 100%; color: currentColor; fill: currentColor; stroke: currentColor; } .rail-container.collapsed .rail-actions { max-height: 0; opacity: 0; overflow: hidden; padding: 0; transition: max-height 0.2s ease, opacity 0.15s ease; } .rail-container.expanded .rail-actions, .rail-container.highlighting .rail-actions { max-height: 300px; opacity: 1; transition: max-height 0.2s ease, opacity 0.15s ease 0.05s; } .rail-trigger { width: var(--rail-btn-size, 34px); height: var(--rail-btn-size, 34px); border-radius: 9px; background: var(--rail-color-brand); color: var(--rail-color-icon-on-accent); display: flex; align-items: center; justify-content: center; cursor: grab; transition: background 0.16s ease, transform 0.16s ease, box-shadow 0.16s ease; --rail-brand-fill: var(--rail-color-brand); } .rail-trigger:hover, .rail-trigger:focus-visible { background: var(--rail-color-brand-hover); transform: translateY(-1px); box-shadow: 0 2px 6px var(--rail-glow-brand); } :host([data-dragging="true"]) .rail-trigger { cursor: grabbing; background: var(--rail-color-brand-hover); } .rail-trigger:hover { --rail-brand-fill: var(--rail-color-brand-hover); } .rail-trigger > .icon { display: inline-flex; align-items: center; justify-content: center; width: var(--rail-trigger-icon-size, 22px); height: var(--rail-trigger-icon-size, 22px); } .rail-trigger svg { width: 100%; height: 100%; color: currentColor; fill: currentColor; stroke: currentColor; } .rail-actions { position: relative; overflow: visible; display: flex; flex-direction: column; gap: 4px; padding: 4px 0; } .rail-highlight-group { position: relative; display: flex; align-items: center; justify-content: center; } .rail-action-btn { width: var(--rail-btn-size, 34px); height: var(--rail-btn-size, 34px); border-radius: 9px; position: relative; color: var(--rail-color-icon-on-accent); transition: background 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease, transform 0.16s ease; } .rail-action-btn[data-action="save"], .rail-action-btn[data-action="sync"] { background: var(--rail-color-action-save); } .rail-action-btn[data-action="save"]:hover, .rail-action-btn[data-action="save"]:focus-visible, .rail-action-btn[data-action="sync"]:hover, .rail-action-btn[data-action="sync"]:focus-visible { background: var(--rail-color-action-save-hover); transform: translateY(-1px); box-shadow: 0 2px 6px var(--rail-glow-action-save); } .rail-action-btn[data-action="manage"] { background: var(--rail-color-action-manage); } .rail-action-btn[data-action="manage"]:hover, .rail-action-btn[data-action="manage"]:focus-visible { background: var(--rail-color-action-manage-hover); transform: translateY(-1px); box-shadow: 0 2px 6px var(--rail-glow-action-manage); } .rail-action-btn > .icon { display: inline-flex; align-items: center; justify-content: center; width: var(--rail-action-icon-size, 18px); height: var(--rail-action-icon-size, 18px); } .rail-action-btn:focus-visible { outline: 2px solid var(--rail-control-outline); outline-offset: 2px; } .rail-action-btn svg { width: 100%; height: 100%; color: currentColor; fill: currentColor; stroke: currentColor; } .rail-highlight-toggle { border: 1px solid var(--rail-control-outline); } .rail-highlight-toggle[data-highlight-state="inactive"] { background: var(--rail-control-surface); color: var(--rail-icon-muted); box-shadow: none; } .rail-highlight-toggle[data-highlight-state="inactive"]:hover, .rail-highlight-toggle[data-highlight-state="inactive"]:focus-visible { background: var(--rail-control-hover); transform: translateY(-1px); } .rail-highlight-toggle[data-highlight-state="active"] { background: var(--rail-highlight-color, var(--rail-color-primary)); border-color: var(--rail-dot-outline); color: var(--rail-color-text); box-shadow: none; transform: translateY(-1px); } .rail-highlight-toggle[data-highlight-state="active"]:hover, .rail-highlight-toggle[data-highlight-state="active"]:focus-visible { background: var(--rail-highlight-color, var(--rail-color-primary)); box-shadow: 0 2px 6px var(--rail-shadow-black-a18); } .rail-highlight-toggle svg { color: currentColor; fill: currentColor; stroke: currentColor; } .rail-action-btn[aria-label]::after { content: attr(aria-label); position: absolute; right: calc(100% + 8px); top: 50%; transform: translateY(-50%); background: var(--rail-color-text); color: var(--rail-color-white); padding: 2px 8px; border-radius: 4px; font-size: 12px; width: max-content; max-width: min(280px, var(--rail-popover-max-width, calc(100vw - 72px))); white-space: normal; overflow-wrap: anywhere; opacity: 0; pointer-events: none; transition: opacity 0.15s ease; } .rail-action-btn:hover[aria-label]::after, .rail-action-btn:focus-visible[aria-label]::after { opacity: 1; } .color-indicator { position: relative; width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--rail-dot-outline); transition: background 0.16s ease, border-color 0.16s ease, transform 0.16s ease; } .rail-highlight-toggle[data-highlight-state="active"] .color-indicator { border-color: var(--rail-dot-outline); } .color-indicator::before { content: \'\'; display: none; position: absolute; width: 5px; height: 8px; left: 3px; top: 0; border-style: solid; border-color: var(--rail-color-text); border-width: 0 2px 2px 0; transform: rotate(45deg); } .rail-highlight-toggle[aria-pressed="true"] .color-indicator::before { display: block; } .color-palette { position: absolute; right: calc(100% + 4px); top: 50%; transform: translateY(-50%); display: flex; width: max-content; max-width: var(--rail-popover-max-width, calc(100vw - 72px)); flex-wrap: wrap; gap: 4px; padding: 4px; background: var(--rail-popover-surface); border: 1px solid var(--rail-control-outline); border-radius: 8px; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); opacity: 0; pointer-events: none; transition: opacity 0.15s ease; z-index: 2; } .color-palette.visible { opacity: 1; pointer-events: auto; } .color-swatch { flex-shrink: 0; width: 20px; height: 20px; border-radius: 8px; border: 2px solid var(--rail-dot-outline); cursor: pointer; } .color-swatch:hover, .color-swatch:focus-visible { border-color: var(--rail-color-brand); } .color-swatch.selected { border-color: var(--rail-color-brand); outline: 2px solid var(--rail-color-text); outline-offset: -5px; } .rail-status { font-size: 11px; color: var(--rail-color-text-muted); text-align: center; max-width: 34px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 2px; } .rail-error-tooltip { position: absolute; right: calc(100% + 8px); top: 50%; transform: translateY(-50%) translateX(4px); background: var(--rail-error-surface); color: var(--rail-error-text); border: 1px solid var(--rail-error-border); padding: 4px 8px; border-radius: 4px; font-size: 12px; width: max-content; max-width: min(280px, var(--rail-popover-max-width, calc(100vw - 72px))); max-height: calc(100vh - 16px); overflow: auto; white-space: normal; overflow-wrap: anywhere; z-index: 3; opacity: 0; pointer-events: none; transition: opacity 0.2s ease, transform 0.2s ease; } .rail-error-tooltip.visible, .rail-error-tooltip:hover { opacity: 1; transform: translateY(-50%) translateX(0); pointer-events: auto; } .rail-action-btn:has(.rail-error-tooltip.visible)::before, .rail-action-btn:has(.rail-error-tooltip:hover)::before { content: \'\'; position: absolute; right: 100%; top: 0; width: 8px; height: 100%; } :host([data-popover-side="right"]) .rail-action-btn:has(.rail-error-tooltip)::before { left: 100%; right: auto; } :host([data-popover-side="right"]) .color-palette, :host([data-popover-side="right"]) .rail-error-tooltip, :host([data-popover-side="right"]) .rail-action-btn[aria-label]::after { left: calc(100% + 8px); right: auto; } @media (prefers-reduced-motion: reduce) { .rail-container { transition: none; } .rail-close-btn { transition: none; } .rail-container.collapsed .rail-actions { transition: none; } .rail-container.expanded .rail-actions, .rail-container.highlighting .rail-actions { transition: none; } .rail-trigger { transition: none; } .rail-action-btn { transition: none; } .rail-action-btn[aria-label]::after { transition: none; } .color-indicator { transition: none; } .color-palette { transition: none; } .rail-error-tooltip { transition: none; transform: translateY(-50%) translateX(0); } }';

describe('floatingRailStyles', () => {
  describe('getFloatingRailCSS', () => {
    let css;

    beforeAll(() => {
      css = getFloatingRailCSS();
    });

    test('inactive 黃色色點與控制使用獨立中性邊界，Light / Dark 分別映射', () => {
      expect(extractRuleBlock(css, '.rail-highlight-toggle').block).toMatch(
        /border:\s*1px solid var\(--rail-control-outline\)/
      );
      expect(
        extractRuleBlock(css, '.rail-highlight-toggle[data-highlight-state="inactive"]').block
      ).toMatch(/background:\s*var\(--rail-control-surface\)/);
      expect(extractRuleBlock(css, '.color-indicator').block).toMatch(
        /border:\s*2px solid var\(--rail-dot-outline\)/
      );
      const light = extractRuleBlock(css, ':host').block;
      const dark = extractMediaBlock(css, '(prefers-color-scheme: dark)').block;
      expect(light).toContain('--rail-control-outline: #596579');
      expect(dark).toContain('--rail-control-outline: #94a3b8');
      expect(dark).toContain('--rail-dot-outline: #596579');
    });

    test('active 以 aria-pressed 同步顯示勾形，保留目前選色填色', () => {
      expect(
        extractRuleBlock(
          css,
          '.rail-highlight-toggle[aria-pressed="true"] .color-indicator::before'
        ).block
      ).toMatch(/display:\s*block/);
      expect(extractRuleBlock(css, '.color-indicator::before').block).toMatch(
        /border-style:\s*solid/
      );
      expect(
        extractRuleBlock(css, '.rail-highlight-toggle[data-highlight-state="active"]').block
      ).toMatch(/background:\s*var\(--rail-highlight-color/);
    });

    test('palette 具備獨立表面與可辨識色點邊界，actions 保留可見 focus', () => {
      expect(extractRuleBlock(css, '.color-palette').block).toMatch(
        /background:\s*var\(--rail-popover-surface\)/
      );
      expect(extractRuleBlock(css, '.color-swatch').block).toMatch(
        /border:\s*2px solid var\(--rail-dot-outline\)/
      );
      expect(extractRuleBlock(css, '.rail-action-btn:focus-visible').block).toMatch(
        /outline:\s*2px solid var\(--rail-control-outline\)/
      );
    });

    test('應為容器套用玻璃化容器（surface + backdrop-filter）', () => {
      expect(css).toMatch(/\.rail-container\s*\{[\s\S]*?backdrop-filter:\s*blur\(12px\)/);
      expect(css).toMatch(/-webkit-backdrop-filter:\s*blur\(12px\)/);
      expect(css).toContain(UI_TOKENS.theme.light.surface);
    });

    test('應有 prefers-color-scheme: dark media query 並切換 surface', () => {
      expect(css).toMatch(/@media\s*\(prefers-color-scheme:\s*dark\)/);
      const { block: darkModeBlock } = extractMediaBlock(css, '(prefers-color-scheme: dark)');
      expectRuleContains(
        darkModeBlock,
        ':host',
        new RegExp(String.raw`--rail-surface:\s*${escapeRegExp(UI_TOKENS.theme.dark.surface)}`)
      );
      expectRuleContains(
        darkModeBlock,
        ':host',
        new RegExp(String.raw`--rail-border:\s*${escapeRegExp(UI_TOKENS.theme.dark.border)}`)
      );
    });

    test('trigger tile 應套用 brand 色與 white icon 色變數並以 var() 引用', () => {
      const { block: hostBlock } = extractRuleBlock(css, ':host');
      expect(hostBlock).toMatch(/--rail-color-brand:\s*#F47565/i);
      expect(hostBlock).toMatch(/--rail-color-icon-on-accent:\s*#FFFFFF/i);
      expect(extractRuleBlock(css, '.rail-trigger').block).toMatch(
        /background:\s*var\(--rail-color-brand\)/
      );
      expect(extractRuleBlock(css, '.rail-trigger').block).toMatch(
        /color:\s*var\(--rail-color-icon-on-accent\)/
      );
    });

    test('save / sync tile 應套用 actionSave 色變數並以 var() 引用', () => {
      expect(css).toMatch(/--rail-color-action-save:\s*#0A84FF/i);
      expect(css).toMatch(
        /\.rail-action-btn\[data-action="save"\][^{]*,\s*\.rail-action-btn\[data-action="sync"\][^{]*\{[\s\S]*?background:\s*var\(--rail-color-action-save\)/
      );
    });

    test('manage tile 應套用 actionManage violet 色變數並以 var() 引用，避免與 light/dark 容器底色混同', () => {
      expect(css).toMatch(/--rail-color-action-manage:\s*#8B5CF6/i);
      expect(css).toMatch(
        /\.rail-action-btn\[data-action="manage"\]\s*\{[\s\S]*?background:\s*var\(--rail-color-action-manage\)/
      );
    });

    test('rail-action-btn svg 應顯式宣告 color/fill/stroke 為 currentColor 以修正 stroke 染色 bug', () => {
      expect(css).toMatch(
        /\.rail-action-btn\s+svg\s*\{[\s\S]*?color:\s*currentColor;[\s\S]*?fill:\s*currentColor;[\s\S]*?stroke:\s*currentColor;/
      );
    });

    test('highlight tile inactive 使用中性表面與 muted icon，hover 改變表面', () => {
      expect(
        extractRuleBlock(css, '.rail-highlight-toggle[data-highlight-state="inactive"]').block
      ).toMatch(/background:\s*var\(--rail-control-surface\)/);
      expect(
        extractRuleBlock(
          css,
          '.rail-highlight-toggle[data-highlight-state="inactive"]:focus-visible'
        ).block
      ).toMatch(/background:\s*var\(--rail-control-hover\)/);
    });

    test('highlight tile active 應使用實色背景與深色 icon stroke', () => {
      expect(css).toMatch(
        /\[data-highlight-state="active"\]\s*\{[\s\S]*?background:\s*var\(--rail-highlight-color,\s*var\(--rail-color-primary\)\)/
      );
      expect(css).toMatch(
        /\[data-highlight-state="active"\]\s*\{[\s\S]*?color:\s*var\(--rail-color-text\)/
      );
    });

    test('color-swatch selected 應使用 brand 色變數並以 var() 引用', () => {
      expect(css).toMatch(
        /\.color-swatch\.selected\s*\{[\s\S]*?border-color:\s*var\(--rail-color-brand\)/
      );
    });

    test('應包含 .rail-error-tooltip 樣式', () => {
      expect(css).toContain('.rail-error-tooltip');
      expect(css).toContain('position: absolute');
      expect(css).toContain('opacity: 0');
      expect(css).toContain('pointer-events: none');
    });

    test('getFloatingRailCSS 輸出應與 Golden 等價 (characterization)', () => {
      expect(normalizeRailCSS(css)).toBe(EXPECTED_FLOATING_RAIL_CSS_NORMALIZED);
    });

    test('reduced-motion 規則順序應晚於所有常規 transition 規則', () => {
      const normalized = normalizeRailCSS(css);
      const reducedMotionQuery = '@media (prefers-reduced-motion: reduce)';
      const { index: reducedMotionIndex, block: reducedMotionBlock } = extractMediaBlock(
        css,
        '(prefers-reduced-motion: reduce)'
      );
      const lastRegularTransitionIndex = normalized
        .slice(0, reducedMotionIndex)
        .lastIndexOf('transition:');
      const transitionSelectors = [
        '.rail-container',
        '.rail-close-btn',
        '.rail-container.collapsed .rail-actions',
        '.rail-container.expanded .rail-actions, .rail-container.highlighting .rail-actions',
        '.rail-trigger',
        '.rail-action-btn',
        '.rail-action-btn[aria-label]::after',
        '.color-indicator',
        '.color-palette',
        '.rail-error-tooltip',
      ];

      expect(reducedMotionIndex).toBe(normalized.lastIndexOf(reducedMotionQuery));
      expect(reducedMotionIndex).toBeGreaterThan(lastRegularTransitionIndex);

      for (const selector of transitionSelectors) {
        const regularRule = extractRuleBlock(normalized, selector);
        const reducedRule = extractRuleBlock(reducedMotionBlock, selector);

        expect(regularRule.block).toMatch(/transition:\s*(?!none)/);
        expect(reducedRule.block).toMatch(/transition:\s*none/);
        expect(reducedMotionIndex + reducedRule.index).toBeGreaterThan(regularRule.index);
      }
    });
  });

  describe('injectRailStylesIntoShadowRoot', () => {
    test('重用舊版樣式時更新同一個 style，不重複注入', () => {
      const root = document.createElement('div').attachShadow({ mode: 'open' });
      const legacyStyle = document.createElement('style');
      legacyStyle.textContent = '.old-rail {}';
      root.append(legacyStyle);
      injectRailStylesIntoShadowRoot(root);
      injectRailStylesIntoShadowRoot(root);
      expect(root.querySelectorAll('style')).toHaveLength(1);
      expect(legacyStyle.textContent).toBe(getFloatingRailCSS());
    });
    test('應將 style 元素加入 shadow root', () => {
      const host = document.createElement('div');
      document.body.append(host);
      const shadowRoot = host.attachShadow({ mode: 'open' });

      injectRailStylesIntoShadowRoot(shadowRoot);

      const styleEl = shadowRoot.querySelector('style');
      expect(styleEl).not.toBeNull();
      expect(styleEl.textContent).toContain('.rail-container');
    });
  });

  describe('CSS variable fallbacks', () => {
    test('host top uses var(--rail-top, 50%)', () => {
      const css = getFloatingRailCSS();
      expect(css).toMatch(/top:\s*var\(--rail-top,\s*50%\)/);
    });

    test('rail-trigger and rail-action-btn use var(--rail-btn-size, 34px)', () => {
      const css = getFloatingRailCSS();
      const matches = css.match(/var\(--rail-btn-size,\s*34px\)/g);
      expect(matches).not.toBeNull();
      expect(matches.length).toBeGreaterThanOrEqual(4);
    });

    test('rail-trigger svg uses var(--rail-trigger-icon-size, 22px)', () => {
      const css = getFloatingRailCSS();
      const matches = css.match(/var\(--rail-trigger-icon-size,\s*22px\)/g);
      expect(matches).not.toBeNull();
      expect(matches.length).toBeGreaterThanOrEqual(2);
    });

    test('rail-action-btn svg uses var(--rail-action-icon-size, 18px)', () => {
      const css = getFloatingRailCSS();
      const matches = css.match(/var\(--rail-action-icon-size,\s*18px\)/g);
      expect(matches).not.toBeNull();
      expect(matches.length).toBeGreaterThanOrEqual(2);
    });

    test('[REGRESSION] rail-trigger > .icon wrapper 應跟著 trigger icon size CSS variable，避免 small 模式錯位', () => {
      const css = getFloatingRailCSS();
      expect(css).toMatch(
        /\.rail-trigger\s*>\s*\.icon\s*\{[\s\S]*?width:\s*var\(--rail-trigger-icon-size,\s*22px\)[\s\S]*?height:\s*var\(--rail-trigger-icon-size,\s*22px\)/
      );
    });

    test('[REGRESSION] rail-action-btn > .icon wrapper 應跟著 action icon size CSS variable，避免 small 模式錯位', () => {
      const css = getFloatingRailCSS();
      expect(css).toMatch(
        /\.rail-action-btn\s*>\s*\.icon\s*\{[\s\S]*?width:\s*var\(--rail-action-icon-size,\s*18px\)[\s\S]*?height:\s*var\(--rail-action-icon-size,\s*18px\)/
      );
    });
  });
});
