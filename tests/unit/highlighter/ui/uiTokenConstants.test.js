/**
 * @jest-environment node
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { UI_TOKENS } from '../../../../styles/ui-token-constants.js';
import { UI_TOKENS as MOCK_TOKENS } from './uiTokenConstantsMock.js';

const css = readFileSync(path.join(process.cwd(), 'styles/ui-tokens.css'), 'utf8');

test.each(['light', 'dark'])('%s control tokens 在 CSS、JS 與 native ESM mock 維持一致', scheme => {
  const roles = {
    controlSurface: 'control-surface',
    controlHover: 'control-hover',
    controlOutline: 'control-outline',
    popoverSurface: 'popover-surface',
  };
  for (const [property, token] of Object.entries(roles)) {
    const cssValue = css.match(new RegExp(String.raw`--theme-${token}-${scheme}:\s*([^;]+);`))?.[1];
    expect(cssValue).toBeDefined();
    expect(UI_TOKENS.theme[scheme][property]).toBe(cssValue);
    expect(MOCK_TOKENS.theme[scheme][property]).toBe(cssValue);
  }
});
