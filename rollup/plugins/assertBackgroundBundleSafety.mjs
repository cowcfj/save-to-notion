import { standaloneChunk, walkOutput } from '../shared/standaloneChunk.mjs';

const TEST_TOKENS = [
  '__UNIT_TESTING__',
  'TEST_EXPOSURE_START',
  'TEST_EXPOSURE_END',
  'backgroundLifecycleTestSurface',
  'setBackgroundLifecycleTestSurface',
  '"actionHandlers"',
  "'actionHandlers'",
];
const DOM_NAMES = new Set(['document', 'window']);

function readsGlobalPattern(pattern, source) {
  if (pattern?.type !== 'ObjectPattern' || !['globalThis', 'self'].includes(source?.name))
    return false;
  return pattern.properties.some(({ key, computed }) =>
    DOM_NAMES.has(key?.value ?? (computed ? undefined : key?.name))
  );
}

function referencesDom(node, parent, key) {
  if (node.type === 'VariableDeclarator') return readsGlobalPattern(node.id, node.init);
  if (node.type === 'AssignmentExpression') return readsGlobalPattern(node.left, node.right);
  if (node.type === 'MemberExpression' && ['globalThis', 'self'].includes(node.object.name)) {
    return DOM_NAMES.has(node.computed ? node.property.value : node.property.name);
  }
  if (node.type !== 'Identifier' || !DOM_NAMES.has(node.name)) return false;
  // tab.window、{ document: value } 的非計算鍵並非全域變數。
  return parent.computed || (key !== 'property' && key !== 'key');
}

export function assertBackgroundBundleSafety({ production = true } = {}) {
  return {
    name: 'assert-background-bundle-safety',
    generateBundle(options, bundle) {
      if (options.format !== 'es') this.error('background.js requires ES module output');
      const entry = standaloneChunk(bundle, 'background.js');
      if (production) {
        const leak =
          TEST_TOKENS.find(token => entry.code.includes(token)) ??
          Object.keys(entry.modules).find(id => id.endsWith('backgroundLifecycleTestSurface.js'));
        if (leak) this.error(`background.js contains test code: ${leak}`);
      }
      walkOutput(this.parse(entry.code), (node, eager, parent, key) => {
        if (node.type === 'ImportExpression') this.error('background.js contains import()');
        if (eager && referencesDom(node, parent, key)) {
          this.error(
            `background.js top-level DOM access at ${node.start}: ${entry.code.slice(node.start, node.end)}`
          );
        }
      });
    },
  };
}
