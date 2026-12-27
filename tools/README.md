# Tools

This directory contains repo-local automation used by tests, CI, release packaging, and focused diagnostics. Keep this catalog current when adding, removing, or retiring a tool.

## Active Tools

`check-release-readiness.mjs` checks main push runs before Release Please. `source` verifies the bot draft ID and commit for automatic releases, or the published tag for manual ZIP repair, and emits `sha=<commit>`. `verify` checks the checkout, version and measured ZIP before upload. Metadata and the ZIP must be at their expected checkout paths, not symlinks. Only `publish` writes to GitHub: on a main push it verifies the gates again, checks the single uploaded ZIP digest and promotes the same draft by ID. GitHub creates the tag on publication.

`check-release-pr.mjs` reads the event JSON on stdin, checks the PR author, repository, branch and five modified release files (`MODIFIED_FILES` from `paths-filter`), and emits `release-pr=true` or `release-pr=false` on stdout. CI and Coverage Gate run the verifier from the PR base SHA in the runner's temporary directory. If the base lacks the verifier or the paths do not match, normal PR routing applies.

| Tool                                  | Status                      | Purpose                                                                                                                                                                | Primary caller / owner                                                                |
| ------------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `merge-vitest-coverage.mjs`           | Active coverage gate        | Requires `coverage-final.json` in both `shard-0` and `shard-1` (CI: `vitest-coverage-shard-0` and `-1`), checks thresholds and writes `coverage/native-esm/lcov.info`. | `npm run test:coverage:merge`                                                         |
| `audit-page-shared-chunks.mjs`        | Active retained diagnostic  | Audits built `dist/pages/*.js` page entry shared imports; hard-fails page-entry violations and prints warning-only breadth evidence.                                   | Manual bundle review; `tests/contract/incumbent/ci/audit-page-shared-chunks.test.mjs` |
| `bundle-boundary-sentinels.mjs`       | Active helper module        | Shared sentinel definitions for bundle boundary and page shared chunk audits.                                                                                          | Boundary tooling and contract tests                                                   |
| `check-extension-package-surface.mjs` | Active package hard gate    | Verifies the unpacked extension package file surface and auth callback/package invariants.                                                                             | CI/release/local package gates                                                        |
| `check-message-boundaries.mjs`        | Active bundle hard gate     | Verifies built bundle message-boundary sentinels and cross-boundary leakage rules.                                                                                     | CI/release/local bundle gates                                                         |
| `check-size-gates.mjs`                | Active size hard/delta gate | Enforces bundle and package size budgets.                                                                                                                              | CI/release/local size gates                                                           |
| `inject-manifest-key.mjs`             | Active packaging helper     | Copies `manifest.json` and injects an optional local development extension key.                                                                                        | `tools/package-extension.sh`                                                          |
| `package-extension.sh`                | Active packaging helper     | Builds release/unpacked extension package contents from `dist/`, `pages/`, `styles/`, and static assets.                                                               | `npm run package:local-unpacked`, release workflows                                   |
| `static-import-parser.mjs`            | Active helper module        | Parses static import/export specifiers for boundary and bundle-shape checks.                                                                                           | Boundary tooling and contract tests                                                   |

## Release recovery

- An unfinished bot draft blocks new automatic releases. Inspect the original run and draft ID. After correcting a transient failure, use **Re-run failed jobs** in that run, not a fresh dispatch or a rerun of all jobs.
- If upload already succeeded and only `publish` failed, retry that job with its original inputs after confirming the draft, target SHA and ZIP digest. An existing asset is never overwritten.
- If the creation or upload outcome is ambiguous, the original run cannot be resumed, or the tag already exists, stop and inspect the release, tag, asset and PR labels before taking any manual action. Do not retag, delete or publish a draft to bypass verification. Manual dispatch only repairs a missing ZIP on an already published release.

## Retired Surfaces

This tracked catalog is the GitHub-visible record for retired tool surfaces.
Current checks and ownership live in the tracked targets listed below.

| Retired surface                                  | Replacement / current owner                                                                                                                                                          |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `report-native-default-runner-blockers.mjs`      | `tests/contract/native-default/ci/nativeDefaultRunnerContract.test.mjs`, `vitest.config.mjs`, `npm run test:coverage`                                                                |
| `report-native-default-runner-blockers-core.mjs` | Retired with the classifier CLI; current ownership is covered by `tests/contract/native-default/ci/nativeDefaultRunnerContract.test.mjs`                                             |
| `probe-root-esm-package-markers.mjs`             | `tests/contract/ci/vitestRunnerContract.test.mjs`, `tests/contract/native-default/ci/nativeDefaultRunnerContract.test.mjs`, `tools/check-message-boundaries.mjs`, package/size gates |
| `probe-root-esm-package-markers-core.mjs`        | Retired with the completed root ESM temp-copy rehearsal CLI; current proof uses the live root checks above                                                                           |

`tools/coverage/` is not an active tool; it is a local artifact directory.
