import { relative } from 'node:path';
import { standaloneChunk, walkOutput } from '../shared/standaloneChunk.mjs';

export function assertSingleIifeBundle(fileName) {
  return {
    name: 'assert-single-iife-bundle',
    generateBundle(options, bundle) {
      if (options.format !== 'iife' || !options.inlineDynamicImports) {
        this.error(`${fileName} requires IIFE with inlineDynamicImports`);
      }
      const entry = standaloneChunk(bundle, fileName);
      // inlineDynamicImports 會消去 import()，仍須檢查被內嵌的來源。
      for (const id of Object.keys(entry.modules)) {
        const path = relative(process.cwd(), id).replaceAll('\\', '/');
        if (
          path.startsWith('scripts/background/') ||
          path === 'scripts/background.js' ||
          path.startsWith('pages/')
        ) {
          this.error(`${fileName} includes extension-only module: ${id}`);
        }
      }
      walkOutput(this.parse(entry.code), node => {
        if (node.type === 'ImportExpression') this.error(`${fileName} contains import()`);
      });
    },
  };
}
