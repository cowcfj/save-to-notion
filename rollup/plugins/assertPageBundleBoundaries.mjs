const LIGHT_ENTRIES = new Set(['popup', 'sidepanel', 'update-notification']);
const OPTIONS_ONLY = [
  'MigrationTool',
  'DriveCloudSyncController',
  'SearchableDatabaseSelector',
].map(name => `/pages/options/${name}.js`);

function modulePaths(chunk) {
  return Object.keys(chunk.modules).map(id => '/' + id.replaceAll('\\', '/'));
}

function checkStartup(entry, bundle) {
  // imports 是輸出檔名。只追蹤靜態邊，保留真正延遲載入的模組。
  const pending = new Set([entry]);
  for (const chunk of pending) {
    const heavy = modulePaths(chunk).find(id => OPTIONS_ONLY.some(path => id.endsWith(path)));
    if (heavy) throw new Error(`${entry.name} loads ${heavy} via ${chunk.fileName}`);
    for (const file of chunk.imports) {
      if (bundle[file]?.type !== 'chunk')
        throw new Error(`${entry.name} unresolved chunk: ${file}`);
      pending.add(bundle[file]);
    }
  }
}

export function assertPageBundleBoundaries() {
  return {
    name: 'assert-page-bundle-boundaries',
    generateBundle(options, bundle) {
      if (options.format !== 'es' || options.hoistTransitiveImports !== false) {
        this.error('Pages require ES output without hoistTransitiveImports');
      }
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        if (modulePaths(chunk).some(id => id.endsWith('/scripts/background.js'))) {
          this.error(`Pages chunk ${chunk.fileName} includes scripts/background.js`);
        }
        if (chunk.isEntry && LIGHT_ENTRIES.has(chunk.name)) checkStartup(chunk, bundle);
      }
    },
  };
}
