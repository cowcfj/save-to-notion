import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export function createCiFixture() {
  mkdirSync('.tmp', { recursive: true });
  const root = path.resolve(mkdtempSync('.tmp/ci-contract-'));
  const fixturePath = name => {
    if (path.isAbsolute(name) || name.split(path.sep).includes('..')) {
      throw new Error(`Invalid fixture path: ${name}`);
    }
    return path.join(root, name);
  };

  return {
    root,
    path: fixturePath,
    writeJson(name, data) {
      const file = fixturePath(name);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, JSON.stringify(data));
    },
    dispose: () => rmSync(root, { recursive: true, force: true }),
  };
}
