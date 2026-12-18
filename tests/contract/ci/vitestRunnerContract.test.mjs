/** @vitest-environment node */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const rootDirectory = path.resolve(testDirectory, '../../..');
const packageJson = JSON.parse(fs.readFileSync(path.join(rootDirectory, 'package.json'), 'utf8'));
const vitestConfig = (await import('../../../vitest.config.mjs')).default;
const readRootFile = relativePath =>
  fs.readFileSync(path.join(rootDirectory, relativePath), 'utf8');

describe('single Vitest runner contract', () => {
  test('the package uses native ESM and Vitest for its default test commands', () => {
    expect(packageJson.type).toBe('module');
    expect(packageJson.scripts.test).toBe('vitest run');
    expect(packageJson.scripts['test:watch']).toBe('vitest');
    expect(packageJson.scripts['test:quick']).toBe('vitest run --changed');
    expect(packageJson.scripts['test:coverage']).toBe('npm run test:coverage:assert');
    expect(packageJson.scripts['test:ci']).toBe('npm run test:coverage');
    expect(packageJson.scripts['test:vitest']).toBeUndefined();
    expect(packageJson.scripts['test:coverage:native-esm:assert']).toBe('npm run test:coverage');
  });

  test('one Vitest config owns the default and background VM projects', () => {
    const projects = vitestConfig.test.projects;
    expect(projects).toHaveLength(2);
    expect(projects.map(project => project.test.name)).toEqual(['default', 'background-vm']);

    const defaultProject = projects[0].test;
    expect(defaultProject.include).toContain('tests/contract/**/*.test.{js,mjs}');
    expect(defaultProject.exclude).not.toContain(
      'tests/unit/config/coverageExclusionsContract.test.js'
    );
    expect(defaultProject.setupFiles).toEqual(['./tests/vitest.setup.mjs']);
    expect(projects[1].test.include).toEqual(
      expect.arrayContaining([
        'tests/unit/background.test.cjs',
        'tests/native-esm/background/background-vm-context.native-esm.test.mjs',
      ])
    );
  });

  test('Vitest and V8 coverage dependencies are declared without direct Babel packages', () => {
    expect(packageJson.devDependencies.vitest).toBeDefined();
    expect(packageJson.devDependencies['@vitest/coverage-v8']).toBeDefined();
    expect(
      Object.keys(packageJson.devDependencies).filter(name =>
        ['babel-jest', '@babel/core', '@babel/preset-env'].includes(name)
      )
    ).toEqual([]);
  });

  test('the runner configuration is ESM and the obsolete Babel config is absent', () => {
    expect(fs.existsSync(path.join(rootDirectory, 'vitest.config.mjs'))).toBe(true);
    expect(fs.existsSync(path.join(rootDirectory, 'babel.config.js'))).toBe(false);
    expect(readRootFile('release-please-config.json')).not.toContain('babel.config.js');
  });
});
