import { standaloneChunk, walkOutput } from '../shared/standaloneChunk.mjs';

export function assertSingleIifeBundle(fileName) {
  return {
    name: 'assert-single-iife-bundle',
    generateBundle(options, bundle) {
      if (options.format !== 'iife' || !options.inlineDynamicImports) {
        this.error(`${fileName} requires IIFE with inlineDynamicImports`);
      }
      const entry = standaloneChunk(bundle, fileName);
      walkOutput(this.parse(entry.code), node => {
        if (node.type === 'ImportExpression') this.error(`${fileName} contains import()`);
      });
    },
  };
}
