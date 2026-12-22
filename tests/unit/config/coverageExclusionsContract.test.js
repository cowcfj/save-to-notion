/** @vitest-environment node */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { vi } from 'vitest';
import vitestConfig from '../../../vitest.config.mjs';

const rootDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
if (process.cwd() !== rootDirectory) {
  throw new Error(`Expected repo root cwd ${rootDirectory}, got ${process.cwd()}`);
}

const coverage = vitestConfig.test.coverage;

function readSonarProperties() {
  return fs
    .readFileSync('sonar-project.properties', 'utf8')
    .split(String.fromCodePoint(10))
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'));
}

function parseSonarPropertyLine(line) {
  const separatorIndex = line.indexOf('=');
  if (separatorIndex === -1) {
    return null;
  }
  const key = line.slice(0, separatorIndex).trim();
  const rawValue = line.slice(separatorIndex + 1);
  const commentIndex = rawValue.indexOf('#');
  const value = (commentIndex === -1 ? rawValue : rawValue.slice(0, commentIndex)).trim();
  return { key, value };
}

function hasSonarProperty(lines, propertyName) {
  return lines.some(line => parseSonarPropertyLine(line)?.key === propertyName);
}

function readSonarPropertyValue(lines, propertyName) {
  return (
    lines.map(line => parseSonarPropertyLine(line)).findLast(entry => entry?.key === propertyName)
      ?.value ?? ''
  );
}

function readCommaSeparatedSonarProperty(lines, propertyName) {
  return readSonarPropertyValue(lines, propertyName)
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);
}

function isExcluded(filePath, pattern) {
  if (!pattern.includes('**/')) {
    return filePath === pattern;
  }
  const [prefix, suffix] = pattern.split('**/');
  return filePath.startsWith(prefix) && filePath.endsWith(suffix.replace('*', ''));
}

function productionJavaScriptFiles() {
  const entries = [
    ...fs.readdirSync('scripts', { recursive: true, withFileTypes: true }),
    ...fs.readdirSync('pages', { recursive: true, withFileTypes: true }),
  ];
  return entries
    .filter(entry => entry.isFile() && entry.name.endsWith('.js'))
    .map(entry => `${entry.parentPath}/${entry.name}`.split(path.sep).join('/'));
}

function coveredProductionFiles() {
  return productionJavaScriptFiles().filter(filePath => {
    const included = coverage.include.some(pattern => {
      const [directory, suffix] = pattern.split('**/');
      return filePath.startsWith(directory) && filePath.endsWith(suffix.replace('*', ''));
    });
    return included && coverage.exclude.every(pattern => !isExcluded(filePath, pattern));
  });
}

describe('V8 coverage and Sonar scope contract', () => {
  test('Sonar property parser normalizes whitespace and ignores comments', () => {
    vi.spyOn(fs, 'readFileSync').mockReturnValue(
      [
        '# comment',
        '  sonar.projectKey=cowcfj_save-to-notion',
        '',
        '# ignored',
        'sonar.sources=scripts,pages',
      ].join(String.fromCodePoint(10))
    );
    expect(readSonarProperties()).toEqual([
      'sonar.projectKey=cowcfj_save-to-notion',
      'sonar.sources=scripts,pages',
    ]);
  });

  test('Sonar property detection accepts whitespace before equals', () => {
    expect(
      hasSonarProperty(['sonar.coverage.exclusions = legacy/**'], 'sonar.coverage.exclusions')
    ).toBe(true);
  });

  test('Sonar values stop before inline comments and use the final duplicate declaration', () => {
    const properties = [
      'sonar.sources=scripts,pages',
      'sonar.sources=site # override earlier declaration',
    ];
    expect(readCommaSeparatedSonarProperty(properties, 'sonar.sources')).toEqual(['site']);
  });

  test('Vitest V8 config selects the exact production source set and thresholds', () => {
    expect(coverage.provider).toBe('v8');
    expect(coverage.include).toEqual(['scripts/**/*.js', 'pages/**/*.js']);
    expect(coveredProductionFiles()).toHaveLength(190);
    expect(coverage.thresholds).toEqual({
      branches: 70,
      functions: 80,
      lines: 80,
      statements: 80,
      'scripts/background/**/*.js': { branches: 75, functions: 85, lines: 85, statements: 85 },
      'scripts/sync/**/*.js': { branches: 75, functions: 85, lines: 85, statements: 85 },
      'scripts/content/**/*.js': { branches: 75, functions: 85, lines: 85, statements: 85 },
    });
    expect(coverage.reporter).toEqual(expect.arrayContaining(['text', 'json', 'lcov']));
    expect(coverage.reportsDirectory).toBe('coverage/native-esm');
  });

  test('the zero-coverage canary is included while build-only inputs stay excluded', () => {
    const includedFiles = new Set(coveredProductionFiles());
    expect(includedFiles.has('pages/update-notification/update-notification.js')).toBe(true);
    expect(includedFiles.has('scripts/config/env/build.example.js')).toBe(false);
    expect(includedFiles.has('scripts/postinstall.js')).toBe(false);
  });

  test('production and test source exclusions remain explicit', () => {
    expect(coverage.exclude).toEqual(
      expect.arrayContaining([
        'scripts/config/index.js',
        'scripts/config/extension/**/*.js',
        'scripts/config/env/build.example.js',
        'scripts/postinstall.js',
        'scripts/highlighter/ui/Toolbar.js',
        'scripts/highlighter/ui/ToolbarRuntime.js',
        'scripts/highlighter/ui/ToolbarState.js',
        'scripts/highlighter/ui/ToolbarUI.js',
        'scripts/highlighter/ui/styles/toolbarStyles.js',
        'scripts/highlighter/ui/components/ColorPicker.js',
        'scripts/highlighter/ui/components/ToolbarContainer.js',
        'scripts/**/*.test.js',
        'scripts/**/*.spec.js',
      ])
    );
  });

  test('SonarCloud automatic analysis does not declare a CI LCOV import contract', () => {
    const sonarProperties = readSonarProperties();
    expect(hasSonarProperty(sonarProperties, 'sonar.javascript.lcov.reportPaths')).toBe(false);
    expect(hasSonarProperty(sonarProperties, 'sonar.coverage.exclusions')).toBe(false);
  });

  test('Sonar source scope includes production and test debt without broad exclusions', () => {
    const sonarProperties = readSonarProperties();
    const sources = readCommaSeparatedSonarProperty(sonarProperties, 'sonar.sources');
    const sourceExclusions = readCommaSeparatedSonarProperty(sonarProperties, 'sonar.exclusions');
    const testSources = readCommaSeparatedSonarProperty(sonarProperties, 'sonar.tests');
    const testInclusions = readCommaSeparatedSonarProperty(
      sonarProperties,
      'sonar.test.inclusions'
    );
    expect(sources).toEqual(expect.arrayContaining(['scripts', 'pages', 'site']));
    expect(sources).toHaveLength(3);
    expect(sourceExclusions).not.toContain('tests/**');
    expect(sourceExclusions).not.toContain('**/*.test.js');
    expect(testSources).toEqual(['tests']);
    expect(testInclusions).toEqual(expect.arrayContaining(['**/*.test.js', '**/*.spec.js']));
  });
});
