import { readFileSync } from 'node:fs';

const privacyPolicy = readFileSync('site/privacy.html', 'utf8');

describe('privacy policy storage and legacy retention disclosures', () => {
  test('distinguishes device-local storage from Chrome Sync storage', () => {
    expect(privacyPolicy).toMatch(
      /OAuth 憑證與保存頁面狀態儲存在此裝置的 chrome\.storage\.local[\s\S]*手動 Integration Token 儲存在 chrome\.storage\.sync/u
    );
    expect(privacyPolicy).toMatch(
      /chrome\.storage\.sync[\s\S]*啟用 Chrome Sync[\s\S]*同步至[\s\S]*其他裝置/u
    );
    expect(privacyPolicy).not.toContain('所有本地儲存的資料將保留在您的設備上');
  });

  test('discloses legacy Managed operation fields without claiming cleanup is complete', () => {
    expect(privacyPolicy).toContain('Notion 頁面 ID');
    expect(privacyPolicy).toContain('blocks_digest');
    expect(privacyPolicy).toContain('next_block_index');
    expect(privacyPolicy).toContain('相關歷史資料及其清理狀態尚未確認');
  });
});
