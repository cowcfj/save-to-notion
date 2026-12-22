/** @vitest-environment node */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vitestConfig from '../../../../vitest.config.mjs';

const rootDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const projects = vitestConfig.test.projects.map(project => project.test);

describe('single Vitest project boundary contract', () => {
  test('the default project selects all migrated cohorts and contract suites', () => {
    const defaultProject = projects.find(project => project.name === 'default');
    expect(defaultProject.include).toEqual(
      expect.arrayContaining([
        'tests/contract/**/*.test.{js,mjs}',
        'tests/native-esm/**/*.native-esm.test.mjs',
        'tests/unit/native-default/**/*.{test,spec}.{js,mjs,cjs}',
        'tests/unit/incumbent/**/*.{test,spec}.{js,mjs,cjs}',
        'tests/integration/native-default/**/*.{test,spec}.{js,mjs,cjs}',
        'tests/integration/incumbent/**/*.{test,spec}.{js,mjs,cjs}',
      ])
    );
    expect(defaultProject.setupFiles).toEqual(['./tests/vitest.setup.mjs']);
  });

  test('background VM tests belong only to their isolated Vitest project', () => {
    const defaultProject = projects.find(project => project.name === 'default');
    const backgroundVmProject = projects.find(project => project.name === 'background-vm');
    const isolatedTests = [
      'tests/vitest-infra/backgroundVmEnv.vitest.test.mjs',
      'tests/unit/background.test.cjs',
      'tests/unit/background/extension-lifecycle.test.cjs',
      'tests/native-esm/background/background-extension-lifecycle.native-esm.test.mjs',
      'tests/native-esm/background/background-lifecycle-depth.native-esm.test.mjs',
      'tests/native-esm/background/background-lifecycle.native-esm.test.mjs',
      'tests/native-esm/background/background-tab-listeners.native-esm.test.mjs',
      'tests/native-esm/background/background-vm-context.native-esm.test.mjs',
    ];
    expect(backgroundVmProject.include).toEqual(isolatedTests);
    expect(defaultProject.exclude).toEqual(expect.arrayContaining(isolatedTests));
    expect(backgroundVmProject.setupFiles).toEqual(['./tests/vitest.setup.mjs']);
    expect(backgroundVmProject.pool).toBe('vmForks');
  });

  test('test directories contain no package markers that can override the root ESM boundary', () => {
    expect(process.cwd()).toBe(rootDirectory);
    const testFiles = fs.readdirSync('tests', {
      recursive: true,
      withFileTypes: true,
    });
    const packageMarkers = testFiles
      .filter(entry => entry.isFile() && entry.name === 'package.json')
      .map(entry => `${entry.parentPath}/${entry.name}`);
    expect(packageMarkers).toEqual([]);
  });

  test('the default and VM projects do not define separate coverage thresholds', () => {
    expect(projects).toHaveLength(2);
    for (const project of projects) {
      expect(project).not.toHaveProperty('coverage');
    }
    expect(vitestConfig.test.coverage.provider).toBe('v8');
    expect(vitestConfig.test.coverage.thresholds).toEqual({
      branches: 70,
      functions: 80,
      lines: 80,
      statements: 80,
      'scripts/background/**/*.js': { branches: 75, functions: 85, lines: 85, statements: 85 },
      'scripts/sync/**/*.js': { branches: 75, functions: 85, lines: 85, statements: 85 },
      'scripts/content/**/*.js': { branches: 75, functions: 85, lines: 85, statements: 85 },
    });
  });
});
