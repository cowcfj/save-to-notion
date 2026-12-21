/** @vitest-environment node */

import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const contractDirectory = path.dirname(fileURLToPath(import.meta.url));
const rootDirectory = path.resolve(contractDirectory, '../../../..');
const eslintCliPath = path.join(rootDirectory, 'node_modules/eslint/bin/eslint.js');

const highComplexitySource = `
function nested(value) {
  if (value) {
    if (value) {
      if (value) {
        if (value) {
          if (value) {
            if (value) {
              if (value) {
                if (value) return value;
              }
            }
          }
        }
      }
    }
  }
  return value;
}
nested(true);
`;

function lintText(relativePath, source) {
  const result = spawnSync(
    process.execPath,
    [
      eslintCliPath,
      '--stdin',
      '--stdin-filename',
      path.join(rootDirectory, relativePath),
      '--format',
      'json',
    ],
    {
      cwd: rootDirectory,
      encoding: 'utf8',
      input: source,
    }
  );

  if (result.error) {
    throw result.error;
  }

  if (![0, 1].includes(result.status)) {
    throw new Error(result.stderr || `ESLint failed with status ${result.status}`);
  }

  return JSON.parse(result.stdout)[0].messages;
}

describe('ESLint policy contract', () => {
  test('保留既有 JSDoc 格式與 explicit guards，不自動採納樣式改寫規則', () => {
    const messages = lintText(
      'scripts/__eslint_policy_contract__.js',
      `
/**
 * 回傳指定值。
 *
 * @param {boolean} first - 第一個條件
 * @param {boolean} second - 第二個條件
 * @returns {number} 結果
 */
function choose(first, second) {
  if (first) return 1;
  if (second) return 1;
  return 0;
}
choose(true, false);
`
    );
    expect(messages).not.toContainEqual(
      expect.objectContaining({ ruleId: 'unicorn/no-asterisk-prefix-in-documentation-comments' })
    );
    expect(messages).not.toContainEqual(
      expect.objectContaining({ ruleId: 'unicorn/prefer-combined-guards' })
    );
  });

  test('browser isolated callbacks 可使用真實 browser globals，但仍檢查遺漏閉包變數', () => {
    const messages = lintText(
      'tests/e2e/specs/__eslint_policy_contract__.js',
      `
const captured = 'outside';
page.evaluate(() => { new Image(); performance.now(); new CustomEvent('ready'); return devicePixelRatio; });
page.evaluate(() => captured);
`
    );
    const isolated = messages.filter(message => message.ruleId === 'unicorn/isolated-functions');
    expect(isolated).toHaveLength(1);
    expect(isolated[0].message).toContain('captured');
  });

  test.each([
    'scripts/background/__eslint_policy_contract__.js',
    'pages/options/__eslint_policy_contract__.js',
    'site/__eslint_policy_contract__.js',
  ])('delegates cognitive complexity checks for %s to Sonar', relativePath => {
    const messages = lintText(relativePath, highComplexitySource);

    expect(messages).not.toContainEqual(
      expect.objectContaining({ ruleId: 'sonarjs/cognitive-complexity' })
    );
  });

  test('keeps cognitive complexity checks enabled outside Sonar-owned JavaScript paths', () => {
    const messages = lintText('tools/__eslint_policy_contract__.js', highComplexitySource);

    expect(messages).toContainEqual(
      expect.objectContaining({ ruleId: 'sonarjs/cognitive-complexity' })
    );
  });

  test.each([
    'scripts/content/__eslint_policy_contract__.js',
    'scripts/highlighter/__eslint_policy_contract__.js',
    'scripts/performance/__eslint_policy_contract__.js',
  ])('keeps restricted-import enforcement active for %s', relativePath => {
    const messages = lintText(relativePath, "import '../config/index.js';\n");

    expect(messages).toContainEqual(
      expect.objectContaining({
        ruleId: 'no-restricted-imports',
        severity: 2,
      })
    );
  });
});
/** @vitest-environment node */
