import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const releaseBranch = 'release-please--branches--main--components--notion-smart-clipper';
const allowedReleaseFiles = new Set([
  '.release-please-manifest.json',
  'CHANGELOG.md',
  'manifest.json',
  'package-lock.json',
  'package.json',
]);

export function isReleasePleasePr(event, files) {
  const pr = event?.pull_request;
  const repository = event?.repository?.full_name;
  if (!repository || !pr || !Array.isArray(files)) return false;
  return (
    pr.base?.repo?.full_name === repository &&
    pr.head?.repo?.full_name === repository &&
    pr.user?.login === 'github-actions[bot]' &&
    pr.user.type === 'Bot' &&
    pr.head.ref === releaseBranch &&
    pr.base.ref === 'main' &&
    pr.changed_files === allowedReleaseFiles.size &&
    files.length === pr.changed_files &&
    new Set(files).size === files.length &&
    files.every(file => allowedReleaseFiles.has(file))
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const event = JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const files = JSON.parse(process.env.MODIFIED_FILES || '[]');
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `release-pr=${isReleasePleasePr(event, files)}\n`);
}
