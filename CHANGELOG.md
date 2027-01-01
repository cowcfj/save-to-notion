# 變更日誌 (CHANGELOG)

## [2.85.1](https://github.com/cowcfj/save-to-notion/compare/v2.85.0...v2.85.1) (2027-01-01)


### 🐛 Bug 修復

* **notion:** restore direct saves and retire managed proxy ([#944](https://github.com/cowcfj/save-to-notion/issues/944)) ([6ab1dd4](https://github.com/cowcfj/save-to-notion/commit/6ab1dd43390c86411ca980259a2c034c51406e31))

## [2.85.0](https://github.com/cowcfj/save-to-notion/compare/v2.84.0...v2.85.0) (2026-12-29)


### ✨ 新功能

* **notion:** add account-bound managed OAuth and resumable saves ([#939](https://github.com/cowcfj/save-to-notion/issues/939)) ([a7785c3](https://github.com/cowcfj/save-to-notion/commit/a7785c3ed2ae735c2b6ea201b06b8ddb39b0a9bd))
* **notion:** reserve managed operations before save ([#943](https://github.com/cowcfj/save-to-notion/issues/943)) ([535695b](https://github.com/cowcfj/save-to-notion/commit/535695b6123131e17f2fecf450b516a0849ff528))

## [2.84.0](https://github.com/cowcfj/save-to-notion/compare/v2.83.1...v2.84.0) (2026-12-23)


### ✨ 新功能

* add Google Drive snapshot history and restore ([#936](https://github.com/cowcfj/save-to-notion/issues/936)) ([c051ee1](https://github.com/cowcfj/save-to-notion/commit/c051ee1ceef81e5dbff3eb649f431c9eb40d0547))
* clarify Google Drive auto-backup status ([#933](https://github.com/cowcfj/save-to-notion/issues/933)) ([3c6c339](https://github.com/cowcfj/save-to-notion/commit/3c6c3391d81c1894fe53bd60c68dfb8e04686b51))

## [2.83.1](https://github.com/cowcfj/save-to-notion/compare/v2.83.0...v2.83.1) (2026-12-21)


### 🐛 Bug 修復

* **content:** isolate Yahoo HK article body ([#930](https://github.com/cowcfj/save-to-notion/issues/930)) ([6162297](https://github.com/cowcfj/save-to-notion/commit/6162297b97e3b9cfd31b9adab04720fc6673764a))
* restrict Yahoo bodyBlocks candidates ([#932](https://github.com/cowcfj/save-to-notion/issues/932)) ([00a02fa](https://github.com/cowcfj/save-to-notion/commit/00a02fa84d108960f726b9277f1c4e71bb1f4ed3))


### ♻️ 代碼重構

* 強化 MV3 打包邊界並收斂 Jest CI 測試執行 ([#909](https://github.com/cowcfj/save-to-notion/issues/909)) ([0622548](https://github.com/cowcfj/save-to-notion/commit/0622548624f67681d3644ab54b050700d62d7b1b))


### ⚡ 效能優化

* **content:** replace Array.from().filter() with single-pass iteration in ReadabilityAdapter ([#841](https://github.com/cowcfj/save-to-notion/issues/841)) ([e8704a9](https://github.com/cowcfj/save-to-notion/commit/e8704a908614f6b9d1780db7135e4bc85964228a))

## [2.83.0](https://github.com/cowcfj/save-to-notion/compare/v2.82.3...v2.83.0) (2026-12-13)


### ✨ 新功能

* **popup:** 完成第二階段版面與狀態呈現 ([#904](https://github.com/cowcfj/save-to-notion/issues/904)) ([23df557](https://github.com/cowcfj/save-to-notion/commit/23df557230030b252fc08521d3f19d2a55237468))


### 🐛 Bug 修復

* **ui:** improve floating rail contrast and popover visibility ([#902](https://github.com/cowcfj/save-to-notion/issues/902)) ([c5f9767](https://github.com/cowcfj/save-to-notion/commit/c5f97679916f994fd65e57fd2d2fea53b6bd6a88))
* **ui:** improve options layout and control feedback ([#905](https://github.com/cowcfj/save-to-notion/issues/905)) ([9e89f4b](https://github.com/cowcfj/save-to-notion/commit/9e89f4b0ea244dde8e31d56d9fab80576c25abff))

## [2.82.3](https://github.com/cowcfj/save-to-notion/compare/v2.82.2...v2.82.3) (2026-12-11)


### 🐛 Bug 修復

* reject invalid content runtime actions ([#897](https://github.com/cowcfj/save-to-notion/issues/897)) ([b86ba99](https://github.com/cowcfj/save-to-notion/commit/b86ba99b35bc923e09cf7509dd042831f8aaa616))
* reject invalid story atom and highlight path types ([#899](https://github.com/cowcfj/save-to-notion/issues/899)) ([927bc66](https://github.com/cowcfj/save-to-notion/commit/927bc66f6c8fe39cb30c321a8121da1aaf91b14c))
* reject malformed Next.js block types ([#901](https://github.com/cowcfj/save-to-notion/issues/901)) ([514eac7](https://github.com/cowcfj/save-to-notion/commit/514eac7f928b23e70e622227dda6d77267204243))

## [2.82.2](https://github.com/cowcfj/save-to-notion/compare/v2.82.1...v2.82.2) (2026-12-11)


### ♻️ 代碼重構

* address Sonar page complexity findings ([#896](https://github.com/cowcfj/save-to-notion/issues/896)) ([fe1052b](https://github.com/cowcfj/save-to-notion/commit/fe1052b8e904eda225895b9296bca0c55eb67850))
* reuse detected markdown content containers ([#890](https://github.com/cowcfj/save-to-notion/issues/890)) ([7d5e433](https://github.com/cowcfj/save-to-notion/commit/7d5e433944cd1a6325a446215fc7931f91d6317c))
* reuse page text in complexity detection ([#892](https://github.com/cowcfj/save-to-notion/issues/892)) ([bc76945](https://github.com/cowcfj/save-to-notion/commit/bc76945edccf188008b598e8dd679e2be0535af9))


### ⚡ 效能優化

* stop parsed Next.js candidate searches early ([#893](https://github.com/cowcfj/save-to-notion/issues/893)) ([16ad3d6](https://github.com/cowcfj/save-to-notion/commit/16ad3d6bb9f6014d98ab1654451d31cbe040bbfd))

## [2.82.1](https://github.com/cowcfj/save-to-notion/compare/v2.82.0...v2.82.1) (2026-12-08)


### 🐛 Bug 修復

* address Sonar accessibility findings and test duplication ([#877](https://github.com/cowcfj/save-to-notion/issues/877)) ([20696cd](https://github.com/cowcfj/save-to-notion/commit/20696cd7581199be71b3a8dd7c1529a2f13b8850))
* **content:** add AbortController timeout to Next.js fetch ([#840](https://github.com/cowcfj/save-to-notion/issues/840)) ([160ecf6](https://github.com/cowcfj/save-to-notion/commit/160ecf6fdce553ac5d0a9ed772ac04e73f18c269))
* gzip Google Drive snapshots and preserve size errors ([#875](https://github.com/cowcfj/save-to-notion/issues/875)) ([cbefc39](https://github.com/cowcfj/save-to-notion/commit/cbefc39ddf2cf75e10fe113f4400769c96ccc97e))
* **i18n:** fix html fallback mismatch and missing keys ([#829](https://github.com/cowcfj/save-to-notion/issues/829)) ([50616ad](https://github.com/cowcfj/save-to-notion/commit/50616adb74d51158e121d92f38890f98c9c52ef5))


### ♻️ 代碼重構

* 🧹 Remove Deprecated API Key Fallback in DataSourceManager ([#826](https://github.com/cowcfj/save-to-notion/issues/826)) ([32155ff](https://github.com/cowcfj/save-to-notion/commit/32155ffc757bf03ba1ce02ddf580695771ec3301))
* 🧹 移除不再使用的 showHighlighter legacy compatibility shim ([#839](https://github.com/cowcfj/save-to-notion/issues/839)) ([042c317](https://github.com/cowcfj/save-to-notion/commit/042c31772282467a4f15186531074d4366e01019))
* obustness image collector url clean ([#831](https://github.com/cowcfj/save-to-notion/issues/831)) ([9d5d437](https://github.com/cowcfj/save-to-notion/commit/9d5d43775d45e9ebb13631877ef67d5246365c54))
* reduce background handler complexity ([#832](https://github.com/cowcfj/save-to-notion/issues/832)) ([70cd276](https://github.com/cowcfj/save-to-notion/commit/70cd2768df32996472e456d2f0e20fb185f31f47))
* reduce background service complexity ([#833](https://github.com/cowcfj/save-to-notion/issues/833)) ([d5703da](https://github.com/cowcfj/save-to-notion/commit/d5703da29289fbfc57471c3607795b9efca2ce06))


### ⚡ 效能優化

* **content:** ⚡ Bolt: replace array chain operations with single-pass iteration in ReadabilityAdapter ([#827](https://github.com/cowcfj/save-to-notion/issues/827)) ([31f7b9c](https://github.com/cowcfj/save-to-notion/commit/31f7b9c5dc98370554683d77bdbb312c51edd0d2))

## [2.82.0](https://github.com/cowcfj/save-to-notion/compare/v2.81.1...v2.82.0) (2026-07-05)


### ✨ 新功能

* **test:** clean up native ESM coverage and implement blocker ledger ([#760](https://github.com/cowcfj/save-to-notion/issues/760)) ([0f9f820](https://github.com/cowcfj/save-to-notion/commit/0f9f820375b65ea7e7941496307a1fdb2d5623f0))
* **tests:** enhance native esm testing and logging consistency ([#762](https://github.com/cowcfj/save-to-notion/issues/762)) ([5a095f3](https://github.com/cowcfj/save-to-notion/commit/5a095f392479f72fc93a0e208dc212b3d9046475))


### 🐛 Bug 修復

* **account:** 移除 legacy auth callback surface ([#810](https://github.com/cowcfj/save-to-notion/issues/810)) ([6876103](https://github.com/cowcfj/save-to-notion/commit/6876103ff9b4df4d7560f95bf541e6e203a9e722))
* **deps:** pin minipass license metadata ([#798](https://github.com/cowcfj/save-to-notion/issues/798)) ([5fbd3de](https://github.com/cowcfj/save-to-notion/commit/5fbd3de876312f782edbc8cd517bbdaca5a83602))
* resolve eslint warnings in background scripts ([#811](https://github.com/cowcfj/save-to-notion/issues/811)) ([e12c3a1](https://github.com/cowcfj/save-to-notion/commit/e12c3a18a438c05065b36cfbed6f7e7c96c3aafc))


### ♻️ 代碼重構

* contain RetryManager module surface ([#802](https://github.com/cowcfj/save-to-notion/issues/802)) ([c384fdc](https://github.com/cowcfj/save-to-notion/commit/c384fdc0b18cb0b46acf3e62ccdee0b98b24b472))
* **eslint:** stabilize eslint policy gate and refactor for performance ([#812](https://github.com/cowcfj/save-to-notion/issues/812)) ([807c0cf](https://github.com/cowcfj/save-to-notion/commit/807c0cf6a454821224576db5dba3a8b501d822e3))
* **module-format:** clean up diagnostics and retire module boundaries ([#809](https://github.com/cowcfj/save-to-notion/issues/809)) ([36dc435](https://github.com/cowcfj/save-to-notion/commit/36dc435e043beefdcc9ed126e3671f21af19146f))
* reduce codescene hotspots ([#800](https://github.com/cowcfj/save-to-notion/issues/800)) ([8ef9e69](https://github.com/cowcfj/save-to-notion/commit/8ef9e69d19416344cf6b615e902d2150d981416b))
* **root:** cut over root package type to module ([#796](https://github.com/cowcfj/save-to-notion/issues/796)) ([57dbeae](https://github.com/cowcfj/save-to-notion/commit/57dbeaeaf57e53385f534c756d32f5b874e23735))
* **tests:** clean up native ESM dual-run scaffolding ([#764](https://github.com/cowcfj/save-to-notion/issues/764)) ([79463b6](https://github.com/cowcfj/save-to-notion/commit/79463b647d104049a7d6d3864d726e1760368c60))

## [2.81.1](https://github.com/cowcfj/save-to-notion/compare/v2.81.0...v2.81.1) (2026-06-24)


### 🐛 Bug 修復

* **auth:** harden auth callback bridge ([#757](https://github.com/cowcfj/save-to-notion/issues/757)) ([ac84e91](https://github.com/cowcfj/save-to-notion/commit/ac84e913723d5fc96ce39f1ea0a01b08fca7bb3b))


### ♻️ 代碼重構

* **auth:** reduce code complexity in auth and drive modules ([#751](https://github.com/cowcfj/save-to-notion/issues/751)) ([36477e0](https://github.com/cowcfj/save-to-notion/commit/36477e0bfdc1646afefe48ec70d8e90387aa780c))
* prefer Number.NaN in update notification parser ([501bb5b](https://github.com/cowcfj/save-to-notion/commit/501bb5b856d09e9059cc38386f8176f6a97f0c33))
* reduce notion auth complexity ([#748](https://github.com/cowcfj/save-to-notion/issues/748)) ([590cb6e](https://github.com/cowcfj/save-to-notion/commit/590cb6e49c72860e803212409c44bbb61827e6ed))
* reduce service complexity ([#756](https://github.com/cowcfj/save-to-notion/issues/756)) ([d2ec657](https://github.com/cowcfj/save-to-notion/commit/d2ec6575701153000ca98b2836610d99b45a0297))
* share update notification version check ([#739](https://github.com/cowcfj/save-to-notion/issues/739)) ([0ab51b8](https://github.com/cowcfj/save-to-notion/commit/0ab51b87e409a8a28bf96e7c8f9d9abd1909a55e))
* simplify PerformanceOptimizer and preloader save shortcut ([#747](https://github.com/cowcfj/save-to-notion/issues/747)) ([6f1186e](https://github.com/cowcfj/save-to-notion/commit/6f1186e6bf0d94e469cffb06daaccf7aef22b4fd))

## [2.81.0](https://github.com/cowcfj/save-to-notion/compare/v2.80.0...v2.81.0) (2026-06-19)


### ✨ 新功能

* add active profile management and session storage support ([#726](https://github.com/cowcfj/save-to-notion/issues/726)) ([8b0e0d9](https://github.com/cowcfj/save-to-notion/commit/8b0e0d994ced1e42e27d8a319c085596516ea1d6))
* add OAuth toggle switch and confirm dialog ([#724](https://github.com/cowcfj/save-to-notion/issues/724)) ([d203490](https://github.com/cowcfj/save-to-notion/commit/d203490981b9e06094b8c3b0bd35d358821a95e1))
* convert options preference checkboxes to switch components ([#731](https://github.com/cowcfj/save-to-notion/issues/731)) ([027a32d](https://github.com/cowcfj/save-to-notion/commit/027a32df15c66cac5fd9d749b93bffbe724db682))
* enhance options with visible preference controls ([#738](https://github.com/cowcfj/save-to-notion/issues/738)) ([07031ec](https://github.com/cowcfj/save-to-notion/commit/07031ec61747f5416eb78a31c38c3c45763801db))
* transition options page to scoped save and preference autosaves ([#732](https://github.com/cowcfj/save-to-notion/issues/732)) ([c990dff](https://github.com/cowcfj/save-to-notion/commit/c990dffaa47142f5b877ae0fa076448922ab0260))


### 🐛 Bug 修復

* **ci:** align jest cache directory ([#729](https://github.com/cowcfj/save-to-notion/issues/729)) ([9fd978c](https://github.com/cowcfj/save-to-notion/commit/9fd978c141742da518eb041a9ad7911faa5e7a76))
* **deps:** update dompurify to 3.4.11 ([#736](https://github.com/cowcfj/save-to-notion/issues/736)) ([69edadc](https://github.com/cowcfj/save-to-notion/commit/69edadc157ee874e378e91dcd28435ca3c1ed2be))
* remove hardcoded jwt fixture and improve HTML sanitization ([#735](https://github.com/cowcfj/save-to-notion/issues/735)) ([49d0cb8](https://github.com/cowcfj/save-to-notion/commit/49d0cb86c2306b61aba35a65f0c549a2a81039dc))


### ♻️ 代碼重構

* deduplicate template status id and use native storage promise ([#733](https://github.com/cowcfj/save-to-notion/issues/733)) ([e61c400](https://github.com/cowcfj/save-to-notion/commit/e61c400d69bb060c9b07e19bd0cd2439d343e50a))
* remediate SonarCloud issues and improve accessibility ([#728](https://github.com/cowcfj/save-to-notion/issues/728)) ([891db3d](https://github.com/cowcfj/save-to-notion/commit/891db3d984cf4c5200d006221041419de84391bf))

## [2.80.0](https://github.com/cowcfj/save-to-notion/compare/v2.79.0...v2.80.0) (2026-06-17)

### ✨ 新功能

- add URL sanitization for logging privacy ([#693](https://github.com/cowcfj/save-to-notion/issues/693)) ([9417b54](https://github.com/cowcfj/save-to-notion/commit/9417b54a06db3ed0b37026a2e82d460e2ee511d6))
- 更新 .gitignore 以排除新文件夾和配置 ([417fbb6](https://github.com/cowcfj/save-to-notion/commit/417fbb6053e8bc239588e974f935d112a564dc31))

### 🐛 Bug 修復

- **a11y:** add missing form labels for accessibility compliance ([a11e809](https://github.com/cowcfj/save-to-notion/commit/a11e809e23cd6770c7cae569baf9b48428f25b95))
- add missing form labels for accessibility compliance ([#714](https://github.com/cowcfj/save-to-notion/issues/714)) ([a11e809](https://github.com/cowcfj/save-to-notion/commit/a11e809e23cd6770c7cae569baf9b48428f25b95))
- enhance URL handling for logging security ([#680](https://github.com/cowcfj/save-to-notion/issues/680)) ([5f0cd18](https://github.com/cowcfj/save-to-notion/commit/5f0cd18111e2aa11da527410f387051e32d4f36f))
- **gitignore:** 補回 promo-images/\*.html 忽略規則 ([6ef1ab5](https://github.com/cowcfj/save-to-notion/commit/6ef1ab5ef2d78d95ec2b82c20c0a56a3a297b8b4))

### ♻️ 代碼重構

- clean up toolbar references and update tests ([#708](https://github.com/cowcfj/save-to-notion/issues/708)) ([b05eefd](https://github.com/cowcfj/save-to-notion/commit/b05eefd1291396cc185e32fd1e26b4d77b0104ee))
- migrate highlight actions to modules ([#715](https://github.com/cowcfj/save-to-notion/issues/715)) ([ea9573c](https://github.com/cowcfj/save-to-notion/commit/ea9573c84a51aaf35e2bbe396986f28e6dae5bc4))
- reduce complexity in DataSourceManager ([#702](https://github.com/cowcfj/save-to-notion/issues/702)) ([336479a](https://github.com/cowcfj/save-to-notion/commit/336479a57ddf176db4ba3bfbb0247873e95a9b1d))
- reduce complexity in page complexity detector ([#691](https://github.com/cowcfj/save-to-notion/issues/691)) ([fe69575](https://github.com/cowcfj/save-to-notion/commit/fe69575c73161040a1a92b2faf019d0bda48b481))
- reduce complexity in popup destination selector ([#698](https://github.com/cowcfj/save-to-notion/issues/698)) ([fc0062e](https://github.com/cowcfj/save-to-notion/commit/fc0062ef248495f1abe604cd22c02620f09c754e))
- reduce complexity in StorageService and introduce StorageMigrationScanner ([#683](https://github.com/cowcfj/save-to-notion/issues/683)) ([e609358](https://github.com/cowcfj/save-to-notion/commit/e60935889c00760d122ffd15e4333ea2759363b4))
- reduce drive cloud sync complexity and download complexity ([#703](https://github.com/cowcfj/save-to-notion/issues/703)) ([af4b714](https://github.com/cowcfj/save-to-notion/commit/af4b71487546998e0d2c7bf3c292c744f272442b))
- reduce duplication in action handler edge case tests ([#706](https://github.com/cowcfj/save-to-notion/issues/706)) ([7e79384](https://github.com/cowcfj/save-to-notion/commit/7e79384651cc4ca9e1dd4ce7952814569679918c))
- reduce highlight cleanup helper complexity ([#687](https://github.com/cowcfj/save-to-notion/issues/687)) ([743911f](https://github.com/cowcfj/save-to-notion/commit/743911fca42821242a5d330c4dddef6928d8855e))
- reduce migration handler complexity ([#684](https://github.com/cowcfj/save-to-notion/issues/684)) ([f77ad7f](https://github.com/cowcfj/save-to-notion/commit/f77ad7f711ce7af8975836feed152a8bb35e7bce))
- reduce path utils complexity ([#690](https://github.com/cowcfj/save-to-notion/issues/690)) ([3d1a4b2](https://github.com/cowcfj/save-to-notion/commit/3d1a4b2489077e5a0de05bf24b75394388d40bd8))
- reduce popup controller complexity ([#678](https://github.com/cowcfj/save-to-notion/issues/678)) ([b432b74](https://github.com/cowcfj/save-to-notion/commit/b432b7484f37f897b48e401b02bdc7df48ebec40))
- reduce ProfileManager createProfile complexity ([#697](https://github.com/cowcfj/save-to-notion/issues/697)) ([7c2065e](https://github.com/cowcfj/save-to-notion/commit/7c2065e01ec8a9bd038d5360e38a1205d8b959eb))
- reduce text search complexity ([#689](https://github.com/cowcfj/save-to-notion/issues/689)) ([ffb33d4](https://github.com/cowcfj/save-to-notion/commit/ffb33d4315cf8d5ac2bed779e603fac1eee0d5b9))
- rename and extend SAVE_PAGE_FROM_RAIL functionality ([#709](https://github.com/cowcfj/save-to-notion/issues/709)) ([8279251](https://github.com/cowcfj/save-to-notion/commit/8279251b7f1480510d69f6f05d7b036778b2da23))
- simplify account callback logic and enhance error handling ([#696](https://github.com/cowcfj/save-to-notion/issues/696)) ([a3c96ab](https://github.com/cowcfj/save-to-notion/commit/a3c96ab829a2dcfc56bdaf6fad408e833b9d7fa0))
- simplify account session refresh logic ([#695](https://github.com/cowcfj/save-to-notion/issues/695)) ([4c56afb](https://github.com/cowcfj/save-to-notion/commit/4c56afb883aafc3766e4e10e2eca486a93106b3f))
- simplify auth manager logic ([#701](https://github.com/cowcfj/save-to-notion/issues/701)) ([79ad0e4](https://github.com/cowcfj/save-to-notion/commit/79ad0e426db12c4539bfa0635d78c0b52e10b838))
- simplify HighlightMigration data migration logic ([#685](https://github.com/cowcfj/save-to-notion/issues/685)) ([89ba8b4](https://github.com/cowcfj/save-to-notion/commit/89ba8b4bea0113371a9e578609f19464b0b5f393))
- simplify InjectionService logging and error handling ([#681](https://github.com/cowcfj/save-to-notion/issues/681)) ([69a3828](https://github.com/cowcfj/save-to-notion/commit/69a382875cc29e6e5af179b48fc2e194345ae2a5))
- simplify MigrationService complexity ([#686](https://github.com/cowcfj/save-to-notion/issues/686)) ([aa7a42a](https://github.com/cowcfj/save-to-notion/commit/aa7a42adc99739fc803ef3dc7612101a994cb26c))
- simplify MigrationTool logic and reduce duplication ([#705](https://github.com/cowcfj/save-to-notion/issues/705)) ([44a119a](https://github.com/cowcfj/save-to-notion/commit/44a119aeb091026eacd5383db91f22aa4bda1b48))
- simplify onboarding logic and error handling ([#700](https://github.com/cowcfj/save-to-notion/issues/700)) ([851fbf0](https://github.com/cowcfj/save-to-notion/commit/851fbf03eeebe8104cfd41d5d23bc6a6ef26a6b7))
- simplify range handling logic ([#688](https://github.com/cowcfj/save-to-notion/issues/688)) ([969bb92](https://github.com/cowcfj/save-to-notion/commit/969bb92ef21db446af9f78fb659d7312b35ab6c8))
- simplify RetryManager logic and address warnings ([#692](https://github.com/cowcfj/save-to-notion/issues/692)) ([071eb52](https://github.com/cowcfj/save-to-notion/commit/071eb52da32a4baf7ba3c78189734b79b6ad8183))
- simplify sidepanel UI complexity ([#699](https://github.com/cowcfj/save-to-notion/issues/699)) ([d42e3d6](https://github.com/cowcfj/save-to-notion/commit/d42e3d6f84f837734717e9227d404573e713ebaa))
- simplify storage health checks and data validation ([#704](https://github.com/cowcfj/save-to-notion/issues/704)) ([38112af](https://github.com/cowcfj/save-to-notion/commit/38112afb898d2cfa03e2f9b69075250b0f1d4686))
- 簡化 HighlightMigration 的數據遷移邏輯 ([89ba8b4](https://github.com/cowcfj/save-to-notion/commit/89ba8b4bea0113371a9e578609f19464b0b5f393))

### 🧹 其他變更

- **ci:** optimize coverage checks by splitting workflow and caching ([#720](https://github.com/cowcfj/save-to-notion/issues/720)) ([80507f3](https://github.com/cowcfj/save-to-notion/commit/80507f3e82d88a4ef896d9407091ade5a3a91906))
- **deps:** bump dompurify from 3.4.7 to 3.4.9 ([#713](https://github.com/cowcfj/save-to-notion/issues/713)) ([d1aa6d7](https://github.com/cowcfj/save-to-notion/commit/d1aa6d703afbfbfc0e065543604b0a956d48438f))
- reduce release-please PR noise ([#712](https://github.com/cowcfj/save-to-notion/issues/712)) ([cda364b](https://github.com/cowcfj/save-to-notion/commit/cda364b3e699967a079ed08982d836f307ae2309))
- 整理 .gitignore，去除重複項目並改善組織結構 ([03ed8f0](https://github.com/cowcfj/save-to-notion/commit/03ed8f070a994652e0abfbfb8b2df3ff7f16c31d))

## [2.79.0](https://github.com/cowcfj/save-to-notion/compare/v2.78.0...v2.79.0) (2026-06-09)

### ✨ 新功能

- Enhance error serialization for IPC with custom properties ([#668](https://github.com/cowcfj/save-to-notion/issues/668)) ([8ce24ed](https://github.com/cowcfj/save-to-notion/commit/8ce24ed74428545f34f588c668e6a607e785113e))
- Optimize CI process and test reporting ([#661](https://github.com/cowcfj/save-to-notion/issues/661)) ([3d6d48f](https://github.com/cowcfj/save-to-notion/commit/3d6d48f74b599d86a443a574849e9e5d4591ba69))
- 優化 CI 流程與測試報告 ([3d6d48f](https://github.com/cowcfj/save-to-notion/commit/3d6d48f74b599d86a443a574849e9e5d4591ba69))

### 🐛 Bug 修復

- 🐛 restore stable URL priority logging and fallback (Phase 3 regression) ([#670](https://github.com/cowcfj/save-to-notion/issues/670)) ([0437251](https://github.com/cowcfj/save-to-notion/commit/043725142e80901bfa6931b53773494f3fadbae2))
- accept long text highlights even with context mismatch ([53224e6](https://github.com/cowcfj/save-to-notion/commit/53224e6c402ca6501c81a8e8875db77e53cae02f))
- accept long text highlights with context mismatch ([#676](https://github.com/cowcfj/save-to-notion/issues/676)) ([53224e6](https://github.com/cowcfj/save-to-notion/commit/53224e6c402ca6501c81a8e8875db77e53cae02f))
- clear highlights using tab URL for content requests ([#674](https://github.com/cowcfj/save-to-notion/issues/674)) ([f71f728](https://github.com/cowcfj/save-to-notion/commit/f71f728aba6d9e060f158c2fd0f85b4e15251b32))
- use Object.hasOwn in highlight handler ([#675](https://github.com/cowcfj/save-to-notion/issues/675)) ([87a99f1](https://github.com/cowcfj/save-to-notion/commit/87a99f17a4c3ac5160e121f8ba40c4d345824d86))
- use optional chaining in logger debug storage ([#672](https://github.com/cowcfj/save-to-notion/issues/672)) ([29b3a98](https://github.com/cowcfj/save-to-notion/commit/29b3a984852034bcb44c3c098b6129cb05e75935))

### ♻️ 代碼重構

- reduce sidepanel complexity ([#673](https://github.com/cowcfj/save-to-notion/issues/673)) ([5701bb5](https://github.com/cowcfj/save-to-notion/commit/5701bb538d61f5629988571b0fc6a33a588a194f))
- reduce storage gateway complexity ([#659](https://github.com/cowcfj/save-to-notion/issues/659)) ([a0985a3](https://github.com/cowcfj/save-to-notion/commit/a0985a36f0de9885ca0558894c44d0399b628776))
- simplify drive snapshot complexity and validation ([#662](https://github.com/cowcfj/save-to-notion/issues/662)) ([bdc36e8](https://github.com/cowcfj/save-to-notion/commit/bdc36e89d5014a70a0b629b7c2ebbbcbd536e61c))
- simplify logger implementation ([#667](https://github.com/cowcfj/save-to-notion/issues/667)) ([c0aa50a](https://github.com/cowcfj/save-to-notion/commit/c0aa50aaf20b280ca625f3c1c80d14f08781b8a3))
- simplify Next.js extractor complexity ([#666](https://github.com/cowcfj/save-to-notion/issues/666)) ([ff80ee6](https://github.com/cowcfj/save-to-notion/commit/ff80ee6fee9e1a3eceb716a58463559f2342d6f4))
- simplify StorageManager logic and structure ([#663](https://github.com/cowcfj/save-to-notion/issues/663)) ([9b8dc62](https://github.com/cowcfj/save-to-notion/commit/9b8dc623b5c0ad6ddc7a6abdafb3299b8bc1992b))
- simplify url utility functions ([#671](https://github.com/cowcfj/save-to-notion/issues/671)) ([b1f0f2f](https://github.com/cowcfj/save-to-notion/commit/b1f0f2fd27b1e220d973ab6476489be2a7e2daa7))

### 🧹 其他變更

- enable cyclomatic complexity warning ([#664](https://github.com/cowcfj/save-to-notion/issues/664)) ([6fc8335](https://github.com/cowcfj/save-to-notion/commit/6fc8335ae3412f30471e6e0ee4514fd043581172))
- remove sanitizer debug scratch ([#665](https://github.com/cowcfj/save-to-notion/issues/665)) ([7e535d9](https://github.com/cowcfj/save-to-notion/commit/7e535d94b73460cad47a050a6ee901fd886f3736))

## [2.78.0](https://github.com/cowcfj/save-to-notion/compare/v2.77.0...v2.78.0) (2026-06-07)

### ✨ 新功能

- implement full-bundle rollup for page scripts ([#658](https://github.com/cowcfj/save-to-notion/issues/658)) ([77bd0c7](https://github.com/cowcfj/save-to-notion/commit/77bd0c774fd72df1a643c193f4e485249ad244cc))

### 🐛 Bug 修復

- correct coverage collection for pages directory ([#640](https://github.com/cowcfj/save-to-notion/issues/640)) ([898013f](https://github.com/cowcfj/save-to-notion/commit/898013f61be7e3c87f7e2583dc44d150d56f7613))
- use optional chaining in sanitizer URI check ([#648](https://github.com/cowcfj/save-to-notion/issues/648)) ([b3c939a](https://github.com/cowcfj/save-to-notion/commit/b3c939a03da280506d0341ba4edff4411e02ab70))

### ♻️ 代碼重構

- centralize message catalog layout ([#655](https://github.com/cowcfj/save-to-notion/issues/655)) ([225565c](https://github.com/cowcfj/save-to-notion/commit/225565cf313960fc9f3e5539e0b46d9f3966fd43))
- decompose Floating Rail CSS structure ([#646](https://github.com/cowcfj/save-to-notion/issues/646)) ([48c5e67](https://github.com/cowcfj/save-to-notion/commit/48c5e672c19d8f443273a834d93c179885fa52a1))
- flatten config facade ([#656](https://github.com/cowcfj/save-to-notion/issues/656)) ([655935e](https://github.com/cowcfj/save-to-notion/commit/655935e0b7ec3345ee2897e6d869c622f20b47ad))
- implement CSS Token-Var Bridge for toast styles ([#644](https://github.com/cowcfj/save-to-notion/issues/644)) ([7aaa2be](https://github.com/cowcfj/save-to-notion/commit/7aaa2bed32a7cc82acb31d1979a31ba8e34b8736))
- improve cohesion in highlight update logic ([#638](https://github.com/cowcfj/save-to-notion/issues/638)) ([402fac5](https://github.com/cowcfj/save-to-notion/commit/402fac5a2c0539b3bb37b6492ae2d11a6883fe26))
- reduce complexity of highlight style merger ([#641](https://github.com/cowcfj/save-to-notion/issues/641)) ([9f25962](https://github.com/cowcfj/save-to-notion/commit/9f2596201ab65c9dfac7df04595ab3c2a1ff1e08))
- reduce cyclomatic complexity in HighlightLookupResolver ([#650](https://github.com/cowcfj/save-to-notion/issues/650)) ([0f8ada1](https://github.com/cowcfj/save-to-notion/commit/0f8ada1ab8a3c6eb04c2c6843598b683d62c4369))
- reduce highlight storage complexity ([#642](https://github.com/cowcfj/save-to-notion/issues/642)) ([73b9df8](https://github.com/cowcfj/save-to-notion/commit/73b9df80d1265335cfe6e4274d1392c9e38a1272))
- remove redundant hex fallbacks in toast styles ([#645](https://github.com/cowcfj/save-to-notion/issues/645)) ([9bd333d](https://github.com/cowcfj/save-to-notion/commit/9bd333d2190ce1b449b1c67585646ec41f4e2a95))
- restructure message module for tree-shaking and highlighting ([#654](https://github.com/cowcfj/save-to-notion/issues/654)) ([68ed45a](https://github.com/cowcfj/save-to-notion/commit/68ed45a8e11bc04c61bb64dd9b950631b6db785e))
- simplify FloatingRail complexity ([#643](https://github.com/cowcfj/save-to-notion/issues/643)) ([9e757b2](https://github.com/cowcfj/save-to-notion/commit/9e757b20c2671ec8c0b7c05223161dfb0aff50c9))
- simplify highlight manager complexity ([#651](https://github.com/cowcfj/save-to-notion/issues/651)) ([d81a25a](https://github.com/cowcfj/save-to-notion/commit/d81a25a3521b7edde51644ed7fdf49dcc035beb8))
- simplify highlighter initialization and listener management ([#647](https://github.com/cowcfj/save-to-notion/issues/647)) ([8ed0f54](https://github.com/cowcfj/save-to-notion/commit/8ed0f54c751023380be4c43f0dd9b6ee5a378fba))
- simplify window API structure ([#649](https://github.com/cowcfj/save-to-notion/issues/649)) ([42a3d40](https://github.com/cowcfj/save-to-notion/commit/42a3d40fb52dc45f532182c04102c7641c6cccdf))

### 🧹 其他變更

- add review pattern guardrails and deduplicate tests ([#652](https://github.com/cowcfj/save-to-notion/issues/652)) ([2b4abe6](https://github.com/cowcfj/save-to-notion/commit/2b4abe61cf555ea5e2c5b118020b8e2c10eb5e61))

## [2.77.0](https://github.com/cowcfj/save-to-notion/compare/v2.76.1...v2.77.0) (2026-06-03)

### ✨ 新功能

- introduce DOMPurify for HTML sanitization ([#634](https://github.com/cowcfj/save-to-notion/issues/634)) ([650a072](https://github.com/cowcfj/save-to-notion/commit/650a0729c8d3ef4b8453eb846060f3dc9959f44e))
- 增加 DOMPurify 進行 HTML 和 SVG 安全消毒 ([c22d3dd](https://github.com/cowcfj/save-to-notion/commit/c22d3ddae598fbe76828fead7947f0dffa8a7cfa))

### ♻️ 代碼重構

- simplify LogSanitizer logic and improve readability ([#637](https://github.com/cowcfj/save-to-notion/issues/637)) ([a96c6be](https://github.com/cowcfj/save-to-notion/commit/a96c6be1f6d36b47d5a5ca05e3889ed67edb65cc))
- simplify security utilities and improve complexity ([#636](https://github.com/cowcfj/save-to-notion/issues/636)) ([7040d1f](https://github.com/cowcfj/save-to-notion/commit/7040d1f322cb9b1ab5ed37f2611fb4941ff3d29e))

## [2.76.1](https://github.com/cowcfj/save-to-notion/compare/v2.76.0...v2.76.1) (2026-06-02)

### ♻️ 代碼重構

- reduce complexity in ReadabilityAdapter ([#622](https://github.com/cowcfj/save-to-notion/issues/622)) ([a27001b](https://github.com/cowcfj/save-to-notion/commit/a27001b7b2e95725a99987964c4ccf9df34b5f64))
- reduce content bridge complexity ([#629](https://github.com/cowcfj/save-to-notion/issues/629)) ([739a01c](https://github.com/cowcfj/save-to-notion/commit/739a01cd468acac360e761b343df72cbe05a24e1))
- reduce DomConverter complexity ([#628](https://github.com/cowcfj/save-to-notion/issues/628)) ([e401a06](https://github.com/cowcfj/save-to-notion/commit/e401a06eaf7d2f5e0d76d7012ece32a4a68f11af))
- reduce notion service complexity ([#624](https://github.com/cowcfj/save-to-notion/issues/624)) ([47ac223](https://github.com/cowcfj/save-to-notion/commit/47ac22348f99b3689d303d30e3eb4ec666a5d282))
- reduce tab service complexity ([#625](https://github.com/cowcfj/save-to-notion/issues/625)) ([4ae9b4e](https://github.com/cowcfj/save-to-notion/commit/4ae9b4e41e08010a2143dbf7b8d54bb8b3a734fd))
- simplify content index and floating rail activation ([#631](https://github.com/cowcfj/save-to-notion/issues/631)) ([7ff40cf](https://github.com/cowcfj/save-to-notion/commit/7ff40cfedf38bfccb6ebe1a753cbea9757055865))
- simplify image collector logic ([#626](https://github.com/cowcfj/save-to-notion/issues/626)) ([1fe5d5a](https://github.com/cowcfj/save-to-notion/commit/1fe5d5a6c26404e555e313ab954061beb8f5d733))
- simplify metadata extraction logic ([#630](https://github.com/cowcfj/save-to-notion/issues/630)) ([bb43bfb](https://github.com/cowcfj/save-to-notion/commit/bb43bfb7a1fc2867b105d3a6830d5490fd21e905))
- simplify options management logic ([#627](https://github.com/cowcfj/save-to-notion/issues/627)) ([da19739](https://github.com/cowcfj/save-to-notion/commit/da19739718eddf37bf6c8a15b17295d8eccb57d2))
- simplify page content service complexity ([#632](https://github.com/cowcfj/save-to-notion/issues/632)) ([8836912](https://github.com/cowcfj/save-to-notion/commit/88369126b84355f1bbafe3d1de249c8d28c42810))
- simplify save handlers complexity ([#623](https://github.com/cowcfj/save-to-notion/issues/623)) ([77fe4ac](https://github.com/cowcfj/save-to-notion/commit/77fe4ac5dfb485cb2cbd5dbd65cda197d7d9fda2))

### 🧹 其他變更

- **deps-dev:** bump the babel group with 2 updates ([#616](https://github.com/cowcfj/save-to-notion/issues/616)) ([9d42764](https://github.com/cowcfj/save-to-notion/commit/9d427643f190cd44f82cd4c0f8ce7d8326c6ad2d))
- **deps-dev:** bump the linters group with 2 updates ([#615](https://github.com/cowcfj/save-to-notion/issues/615)) ([f237c56](https://github.com/cowcfj/save-to-notion/commit/f237c565204374feb623a25aec8e83ae065918ac))
- **deps-dev:** bump the rollup group across 1 directory with 2 updates ([#617](https://github.com/cowcfj/save-to-notion/issues/617)) ([d484df0](https://github.com/cowcfj/save-to-notion/commit/d484df0252c9b53644ec7d04c8a43a5e81571f39))

## [2.76.0](https://github.com/cowcfj/save-to-notion/compare/v2.75.3...v2.76.0) (2026-05-30)

### ✨ 新功能

- add performance testing framework and helpers ([#608](https://github.com/cowcfj/save-to-notion/issues/608)) ([fbcfa82](https://github.com/cowcfj/save-to-notion/commit/fbcfa824c59a4444848bf5f8404450b8c0ad3aec))
- Enhance highlight tool initialization and error handling ([#613](https://github.com/cowcfj/save-to-notion/issues/613)) ([1ce5e69](https://github.com/cowcfj/save-to-notion/commit/1ce5e696677cfa7704030dbe0e4930a5034f6d8b))

### ♻️ 代碼重構

- Adjust TabService status update delay to improve IPC ordering ([#610](https://github.com/cowcfj/save-to-notion/issues/610)) ([3a30be4](https://github.com/cowcfj/save-to-notion/commit/3a30be4b9401247a8a9bd61eb547d576f6f2ec2d))
- Consolidate image URL processing logic ([#614](https://github.com/cowcfj/save-to-notion/issues/614)) ([ecc5171](https://github.com/cowcfj/save-to-notion/commit/ecc5171cdf172286903f804a850ed8dc5a33dff2))
- 重構 imageUtils.js 降低 CodeScene 圈複雜度 ([#612](https://github.com/cowcfj/save-to-notion/issues/612)) ([d551b71](https://github.com/cowcfj/save-to-notion/commit/d551b71c515066abfa59bf8b793aa541954e4ffe))

### ⚡ 效能優化

- **content:** zero-grace stability check for NextJs fallback (P1) ([1aad29e](https://github.com/cowcfj/save-to-notion/commit/1aad29e306e8bc1eef5a9ca050a15ea264ed6819))
- optimize DOM stability check for NextJs fallback ([#611](https://github.com/cowcfj/save-to-notion/issues/611)) ([1aad29e](https://github.com/cowcfj/save-to-notion/commit/1aad29e306e8bc1eef5a9ca050a15ea264ed6819))

## [2.75.3](https://github.com/cowcfj/save-to-notion/compare/v2.75.2...v2.75.3) (2026-05-29)

### 🐛 Bug 修復

- Enhance highlight position logic to handle context disambiguation ([#605](https://github.com/cowcfj/save-to-notion/issues/605)) ([bae4306](https://github.com/cowcfj/save-to-notion/commit/bae43068192a04d084b2b95ea49d7b02d399c1cf))

### ♻️ 代碼重構

- clean up E2E test scenarios ([#606](https://github.com/cowcfj/save-to-notion/issues/606)) ([5ef617c](https://github.com/cowcfj/save-to-notion/commit/5ef617c467ccbb1e897e962fa0a9d3a52fccf34b))
- migrate rollup configurations to shared factories ([#607](https://github.com/cowcfj/save-to-notion/issues/607)) ([dea217f](https://github.com/cowcfj/save-to-notion/commit/dea217f4681d06f9a232b060b9c11ca57f8c5bba))
- Remove named exports from imageUtils.js and add internal comments ([#603](https://github.com/cowcfj/save-to-notion/issues/603)) ([ef254cb](https://github.com/cowcfj/save-to-notion/commit/ef254cb232d31ca1a535ca856916d9251de22c7a))
- 移除不必要的測試常數和環境輔助工具 ([260ac7b](https://github.com/cowcfj/save-to-notion/commit/260ac7bbba1f872e9fff6fd04a0325ccb07cdda3))
- 降低 StorageService 圈複雜度並修復 E2E 測試路徑 ([#595](https://github.com/cowcfj/save-to-notion/issues/595)) ([959e361](https://github.com/cowcfj/save-to-notion/commit/959e36163407c190946d5ae7f1737f7235a351fb))

### 🧹 其他變更

- declare eslint as direct devDependency ([#602](https://github.com/cowcfj/save-to-notion/issues/602)) ([58c8833](https://github.com/cowcfj/save-to-notion/commit/58c88331f557c539f6a805ed7e665ad15f9f3129))
- **knip:** introduce knip static analysis tool and clean unused exports ([#598](https://github.com/cowcfj/save-to-notion/issues/598)) ([ac30b34](https://github.com/cowcfj/save-to-notion/commit/ac30b3451fa99b6deb2ccb99c42a7e384aa8ede8))
- update devDependencies and remove unused default exports ([#597](https://github.com/cowcfj/save-to-notion/issues/597)) ([c142418](https://github.com/cowcfj/save-to-notion/commit/c14241802b5fb32d0349adb5fb6fa2e328b3f246))

## [2.75.2](https://github.com/cowcfj/save-to-notion/compare/v2.75.1...v2.75.2) (2026-05-27)

### 🐛 Bug 修復

- 修正可搜索資料來源選擇器的顯示邏輯 ([#593](https://github.com/cowcfj/save-to-notion/issues/593)) ([20c7b5f](https://github.com/cowcfj/save-to-notion/commit/20c7b5f19651c1d1892333a07adaebab4111e8b6))

## [2.75.1](https://github.com/cowcfj/save-to-notion/compare/v2.75.0...v2.75.1) (2026-05-26)

### ♻️ 代碼重構

- abstract BBC and StoryAtoms conversion logic into modules ([#590](https://github.com/cowcfj/save-to-notion/issues/590)) ([6c915f4](https://github.com/cowcfj/save-to-notion/commit/6c915f40f61ad674139965d71177ad0db690da46))
- Improve readability and maintainability of NextJsExtractor ([#587](https://github.com/cowcfj/save-to-notion/issues/587)) ([3c49bc8](https://github.com/cowcfj/save-to-notion/commit/3c49bc84863b8335ac60bd4d031e53573e424aca))
- reduce complexity in FloatingRail.\_handleSaveSync ([#581](https://github.com/cowcfj/save-to-notion/issues/581)) ([193e99c](https://github.com/cowcfj/save-to-notion/commit/193e99c6675517280a85a5daa48a42765c1cc011))
- Simplify NextJsExtractor logic and improve maintainability ([#592](https://github.com/cowcfj/save-to-notion/issues/592)) ([80a87f4](https://github.com/cowcfj/save-to-notion/commit/80a87f42068caa52741140fa3eb6f09a66b74852))

### 🧹 其他變更

- reduce Complex Conditional weight for NextJsExtractor.js ([#589](https://github.com/cowcfj/save-to-notion/issues/589)) ([df95ea9](https://github.com/cowcfj/save-to-notion/commit/df95ea92eeb973052c5f1f413751804dd48052f8))
- 更新代碼健康規則以包含整體代碼複雜度權重 ([b24f392](https://github.com/cowcfj/save-to-notion/commit/b24f39279a9627dd7e65a65193299416645cb101))

## [2.75.0](https://github.com/cowcfj/save-to-notion/compare/v2.74.0...v2.75.0) (2026-05-23)

### ✨ 新功能

- add pMap utility and refactor migration handler ([#573](https://github.com/cowcfj/save-to-notion/issues/573)) ([e828a63](https://github.com/cowcfj/save-to-notion/commit/e828a63d417857cd78762f329fcf97e86f3cf185))
- Enhance security validation and error handling for background processes ([#562](https://github.com/cowcfj/save-to-notion/issues/562)) ([9ead40c](https://github.com/cowcfj/save-to-notion/commit/9ead40cc414ba658e25a2bd5a0393a657f054b04))
- Improve batch deletion logic to handle exceptions ([#577](https://github.com/cowcfj/save-to-notion/issues/577)) ([7451295](https://github.com/cowcfj/save-to-notion/commit/74512956ddb15eca6f3a53990883050a368f17d3))
- Refactor batch delete logic and improve test coverage ([#574](https://github.com/cowcfj/save-to-notion/issues/574)) ([2379a0b](https://github.com/cowcfj/save-to-notion/commit/2379a0bf78b0e11450a80ffe61b8b4307a92637c))
- Update batch delete response structure for partial success ([#576](https://github.com/cowcfj/save-to-notion/issues/576)) ([d4e38f8](https://github.com/cowcfj/save-to-notion/commit/d4e38f8ab6e85abe7a7778e1c216c34852384c40))
- 更新失敗動畫的變換邏輯 ([218a576](https://github.com/cowcfj/save-to-notion/commit/218a5764361f1c24cd8db303f611f56df1757ba6))
- 為目的地幫助連結添加可存取名稱和 i18n 綁定 ([4d55c92](https://github.com/cowcfj/save-to-notion/commit/4d55c9267f45d9382c0853e1b045fd0041a58e39))

### 🐛 Bug 修復

- 🔒 sanitize MarkdownExtractor cleanDOM to prevent XSS via innerHTML ([#566](https://github.com/cowcfj/save-to-notion/issues/566)) ([3ba4a92](https://github.com/cowcfj/save-to-notion/commit/3ba4a92de2b77141f05b71b8e697280093b5954a))
- 修正 flush 函數中的邏輯判斷 ([567574c](https://github.com/cowcfj/save-to-notion/commit/567574cbd12436ec4252e39fdfa03cdbcb68ab1e))

### ♻️ 代碼重構

- 🧹 Replace console.error with Logger.error in saveHandlers ([#569](https://github.com/cowcfj/save-to-notion/issues/569)) ([0324381](https://github.com/cowcfj/save-to-notion/commit/0324381802a88e16519564b68ab767b2edc84f24))
- **performance:** 🧹 extract validity logic for DOM results ([#568](https://github.com/cowcfj/save-to-notion/issues/568)) ([2838580](https://github.com/cowcfj/save-to-notion/commit/2838580479421a6292d748148fb5d2021b5677bf))
- **performance:** abstract truthy logic for valid DOM results ([2838580](https://github.com/cowcfj/save-to-notion/commit/2838580479421a6292d748148fb5d2021b5677bf))

### ⚡ 效能優化

- ⚡ Bolt: 平行化標註數據批量遷移以提升效能 ([#565](https://github.com/cowcfj/save-to-notion/issues/565)) ([826ea74](https://github.com/cowcfj/save-to-notion/commit/826ea74a85d7dc0de5a75a7454fb40f8cd3fb6af))

## [2.74.0](https://github.com/cowcfj/save-to-notion/compare/v2.73.0...v2.74.0) (2026-05-20)

### ✨ 新功能

- add about author page and related icons ([#547](https://github.com/cowcfj/save-to-notion/issues/547)) ([21f4bfc](https://github.com/cowcfj/save-to-notion/commit/21f4bfc942daa0097ec582a3c2b6c16ec8ff3b5a))
- refactor inline styles and add CSS variables for options page ([#550](https://github.com/cowcfj/save-to-notion/issues/550)) ([d234fff](https://github.com/cowcfj/save-to-notion/commit/d234fffa2cf07601a7d26efc24fd521cd109e8c3))
- 更新 .gitignore 以排除特定構建產物 ([6746a43](https://github.com/cowcfj/save-to-notion/commit/6746a4316528a3bc87a00b49da33bef1845f3c40))

### ♻️ 代碼重構

- add guide messages and integrate i18n support ([#553](https://github.com/cowcfj/save-to-notion/issues/553)) ([5879327](https://github.com/cowcfj/save-to-notion/commit/58793279d751ef768e8ab7e345a20fdee82b6027))
- align margin and gap utilities with canonical spacing tokens ([#561](https://github.com/cowcfj/save-to-notion/issues/561)) ([05d42ca](https://github.com/cowcfj/save-to-notion/commit/05d42ca6b3a779404386f026a0647814cd031cd7))
- migrate visibility toggles to .hidden class ([#557](https://github.com/cowcfj/save-to-notion/issues/557)) ([22695de](https://github.com/cowcfj/save-to-notion/commit/22695de06a4b0c08e5c8661b47fc316721732a75))
- **options-css:** 整體對齊設計變數 ([#551](https://github.com/cowcfj/save-to-notion/issues/551)) ([#555](https://github.com/cowcfj/save-to-notion/issues/555)) ([78a1b6d](https://github.com/cowcfj/save-to-notion/commit/78a1b6daf009fd81a668594373a16b4cae94d6c5))
- restructure composite handlers into a registry mapping table ([#558](https://github.com/cowcfj/save-to-notion/issues/558)) ([c054948](https://github.com/cowcfj/save-to-notion/commit/c05494872abd4164a10447130a5f73c339e80814))
- unify margin styles for auth actions ([#560](https://github.com/cowcfj/save-to-notion/issues/560)) ([df6e2ae](https://github.com/cowcfj/save-to-notion/commit/df6e2ae87908749e12c963497f1ed4d18a0385ab))

### ⚡ 效能優化

- ⚡ Bolt: replace .map().filter() with for-loop in ImageCollector ([#546](https://github.com/cowcfj/save-to-notion/issues/546)) ([23e4a2c](https://github.com/cowcfj/save-to-notion/commit/23e4a2cfd203c0b0bb22d14b84797ced3b60caf0))

## [2.73.0](https://github.com/cowcfj/save-to-notion/compare/v2.72.0...v2.73.0) (2026-05-19)

### ✨ 新功能

- Add session persistence for log buffer ([#541](https://github.com/cowcfj/save-to-notion/issues/541)) ([ad01a34](https://github.com/cowcfj/save-to-notion/commit/ad01a3419faee521328ebf0377a3724612d5f2e6))
- Add update notification page and sidebar UI state management ([#544](https://github.com/cowcfj/save-to-notion/issues/544)) ([deff2da](https://github.com/cowcfj/save-to-notion/commit/deff2da74f200f7a910aa78ecbaa998530f82f8a))
- Refactor authentication and add onboarding process ([#543](https://github.com/cowcfj/save-to-notion/issues/543)) ([157eacd](https://github.com/cowcfj/save-to-notion/commit/157eacdb84a51eb0deed07e5a341e40626ab3f18))

## [2.72.0](https://github.com/cowcfj/save-to-notion/compare/v2.71.1...v2.72.0) (2026-05-17)

### ✨ 新功能

- add saturation protection mechanism for log buffer ([#537](https://github.com/cowcfj/save-to-notion/issues/537)) ([b6eefe4](https://github.com/cowcfj/save-to-notion/commit/b6eefe49dec164bc174e765377de7a29e08a11e4))
- Add Toast manager for improved user feedback ([#539](https://github.com/cowcfj/save-to-notion/issues/539)) ([1356f4a](https://github.com/cowcfj/save-to-notion/commit/1356f4a0a7f462e4e86e9be2b97453e4be923b34))
- user-facing toast for sync-to-Notion failures ([#540](https://github.com/cowcfj/save-to-notion/issues/540)) ([f8382db](https://github.com/cowcfj/save-to-notion/commit/f8382db492d8cdd9ef04364b712e5546b76098d8))

### 🐛 Bug 修復

- 修正高亮清除邏輯與命名空間問題 ([#535](https://github.com/cowcfj/save-to-notion/issues/535)) ([892263d](https://github.com/cowcfj/save-to-notion/commit/892263dc4bdeb11a6e7f0605ec399557e1620524))

## [2.71.1](https://github.com/cowcfj/save-to-notion/compare/v2.71.0...v2.71.1) (2026-05-17)

### 🐛 Bug 修復

- **a11y:** add aria-label to refresh databases icon-only button ([#532](https://github.com/cowcfj/save-to-notion/issues/532)) ([6f8700c](https://github.com/cowcfj/save-to-notion/commit/6f8700c41bcdfb20e0eb0a84a8d9e45dc7b13a53))
- namespace floating rail for extension co-existence ([#529](https://github.com/cowcfj/save-to-notion/issues/529)) ([c0c6240](https://github.com/cowcfj/save-to-notion/commit/c0c62408b231324e16212049f2a037a4626f887e))

## [2.71.0](https://github.com/cowcfj/save-to-notion/compare/v2.70.0...v2.71.0) (2026-05-16)

### ✨ 新功能

- Add close button functionality to floating toolbar ([#500](https://github.com/cowcfj/save-to-notion/issues/500)) ([76d994f](https://github.com/cowcfj/save-to-notion/commit/76d994f82e6fc59c3b3b67fa055dc910bdbc99af))
- Add dead code elimination check for test fixtures ([#511](https://github.com/cowcfj/save-to-notion/issues/511)) ([6d7b6c1](https://github.com/cowcfj/save-to-notion/commit/6d7b6c1c01b50e2d0a25d7e48d70525cb7f18407))
- add floating rail position and size customization ([#515](https://github.com/cowcfj/save-to-notion/issues/515)) ([833a57a](https://github.com/cowcfj/save-to-notion/commit/833a57aa9dcd46e9baf5cc8f897d8ce32ca4a73a))
- Add new API error types and tests ([#524](https://github.com/cowcfj/save-to-notion/issues/524)) ([b37b609](https://github.com/cowcfj/save-to-notion/commit/b37b6095a7123a1b819ec45a51f845caa4f0b812))
- add save button icon toggle functionality ([#503](https://github.com/cowcfj/save-to-notion/issues/503)) ([a6e8f90](https://github.com/cowcfj/save-to-notion/commit/a6e8f9008640f686daef1b4c7b8ad19060f4aaaa))
- Enhance user experience and CI workflow improvements ([#526](https://github.com/cowcfj/save-to-notion/issues/526)) ([6a48b76](https://github.com/cowcfj/save-to-notion/commit/6a48b76f9bd712882fb5b3ed9105ecfd2de3df06))
- Improve error handling for floating sidebar ([#502](https://github.com/cowcfj/save-to-notion/issues/502)) ([d83f8d7](https://github.com/cowcfj/save-to-notion/commit/d83f8d787044976ba1c7d0bcb7acb2477756256b))
- Improve error handling structure and user feedback ([#521](https://github.com/cowcfj/save-to-notion/issues/521)) ([1fc8363](https://github.com/cowcfj/save-to-notion/commit/1fc83632ff7b6d0c04c66a35387321b184b45215))
- Improve highlighter toggle handling logic ([#507](https://github.com/cowcfj/save-to-notion/issues/507)) ([cb12a29](https://github.com/cowcfj/save-to-notion/commit/cb12a29c5ae4919e59c1d96a6332dedc605734c5))
- Remove toggle highlighter functionality ([#510](https://github.com/cowcfj/save-to-notion/issues/510)) ([159c637](https://github.com/cowcfj/save-to-notion/commit/159c637399bdbb8980648571886ee418c8a642ac))
- Replace polling logic with promise for result retrieval ([#514](https://github.com/cowcfj/save-to-notion/issues/514)) ([5b647c4](https://github.com/cowcfj/save-to-notion/commit/5b647c4941e02210bbe97ca946ba257a24a34199))
- Simplify content package and optimize logging ([#505](https://github.com/cowcfj/save-to-notion/issues/505)) ([d510062](https://github.com/cowcfj/save-to-notion/commit/d510062555e9b163e2f8c02857dde76082a2fb19))
- Simplify toolbar creation and enhance testing ([#513](https://github.com/cowcfj/save-to-notion/issues/513)) ([36e92d3](https://github.com/cowcfj/save-to-notion/commit/36e92d3deda3755ff028e52e33aef7947deade18))

### 🐛 Bug 修復

- Adjust alignment of floating toolbar icons ([#528](https://github.com/cowcfj/save-to-notion/issues/528)) ([ac5eef2](https://github.com/cowcfj/save-to-notion/commit/ac5eef24a40d3407e17e83206f35db769a58e131))
- Update error handling to use SCREAMING_SNAKE_CASE error codes ([#523](https://github.com/cowcfj/save-to-notion/issues/523)) ([70b826e](https://github.com/cowcfj/save-to-notion/commit/70b826e7195d811091bda45cb6bfd1297b589d26))

### ⚡ 效能優化

- ⚡ Bolt: Optimize srcset fallback logic in imageUtils ([#517](https://github.com/cowcfj/save-to-notion/issues/517)) ([7615349](https://github.com/cowcfj/save-to-notion/commit/76153490b650bab515eede17de333233116bc392))
- ⚡ Bolt: replace innerHTML/textContent with replaceChildren for DOM updates ([#512](https://github.com/cowcfj/save-to-notion/issues/512)) ([bf39372](https://github.com/cowcfj/save-to-notion/commit/bf39372049c6e17e1478a7303638c263a56cd2f0))

### 🧪 測試

- cover srcset extraction edge cases ([#527](https://github.com/cowcfj/save-to-notion/issues/527)) ([0e0bd11](https://github.com/cowcfj/save-to-notion/commit/0e0bd11d3b4108d79163bc01e1314d37c0095963))

## [2.70.0](https://github.com/cowcfj/save-to-notion/compare/v2.69.0...v2.70.0) (2026-05-13)

### ✨ 新功能

- add save feedback animations with error handling ([#499](https://github.com/cowcfj/save-to-notion/issues/499)) ([0ee4f50](https://github.com/cowcfj/save-to-notion/commit/0ee4f50e39652b5de278783391a80378b0f1c52a))

### 🧹 其他變更

- 更新 .gitignore 以排除 .superpowers 目錄 ([65c1783](https://github.com/cowcfj/save-to-notion/commit/65c1783d3d73204dc2c5c1d586e0f271c97f1fd9))

## [2.69.0](https://github.com/cowcfj/save-to-notion/compare/v2.68.0...v2.69.0) (2026-05-13)

### ✨ 新功能

- Add Floating Rail feature and state management ([#492](https://github.com/cowcfj/save-to-notion/issues/492)) ([adb4d5e](https://github.com/cowcfj/save-to-notion/commit/adb4d5e3544bbc5f2c2e68579c35db7ecc38fa14))
- Optimize DOM operations for performance ([#497](https://github.com/cowcfj/save-to-notion/issues/497)) ([a37ac50](https://github.com/cowcfj/save-to-notion/commit/a37ac509b639ac680e12b34142dbbb0355950242))
- Update floating toolbar styles and functionality ([#496](https://github.com/cowcfj/save-to-notion/issues/496)) ([76e7d94](https://github.com/cowcfj/save-to-notion/commit/76e7d9454675c0525b70c67aaa6a9420f06417a8))

### ⚡ 效能優化

- ⚡ Bolt: Optimize word counting in complexity detection ([#491](https://github.com/cowcfj/save-to-notion/issues/491)) ([84da66f](https://github.com/cowcfj/save-to-notion/commit/84da66ff1d70d66b563de1e2e0c196243783a511))

## [2.68.0](https://github.com/cowcfj/save-to-notion/compare/v2.67.0...v2.68.0) (2026-05-10)

### ✨ 新功能

- 新增 Jules 指令文件 ([f6ffaa7](https://github.com/cowcfj/save-to-notion/commit/f6ffaa7398831e17815ec71af4d7c2b65840461b))

### 🐛 Bug 修復

- improve HTML tag removal logic in createTextBlocks function ([#490](https://github.com/cowcfj/save-to-notion/issues/490)) ([7e62dbf](https://github.com/cowcfj/save-to-notion/commit/7e62dbfdcaecfea87e70a5abd200df174beb0994))

### ♻️ 代碼重構

- Improve tests and stability for `mergeDataSourceConfig` ([#481](https://github.com/cowcfj/save-to-notion/issues/481)) ([6f9740b](https://github.com/cowcfj/save-to-notion/commit/6f9740bdf751605d9d4346d131407bb5c59a74ac))

### 🧹 其他變更

- Remove deprecated injectGlobalStyles no-op function ([#483](https://github.com/cowcfj/save-to-notion/issues/483)) ([3ec6305](https://github.com/cowcfj/save-to-notion/commit/3ec63050e4f5a900bf7c194481859bf4e7348cf4))

## [2.67.0](https://github.com/cowcfj/save-to-notion/compare/v2.66.3...v2.67.0) (2026-05-10)

### ✨ 新功能

- Add technical terms governance rules and unit tests ([#480](https://github.com/cowcfj/save-to-notion/issues/480)) ([5d2f45d](https://github.com/cowcfj/save-to-notion/commit/5d2f45d7b7fe60509cb7ce3c97faef733061abab))
- Integrate UI system and styles ([#476](https://github.com/cowcfj/save-to-notion/issues/476)) ([63ba58f](https://github.com/cowcfj/save-to-notion/commit/63ba58fcfb90d2e86acb8a078c28fa40de6dc62a))
- Optimize technical term matching logic ([#479](https://github.com/cowcfj/save-to-notion/issues/479)) ([1231e40](https://github.com/cowcfj/save-to-notion/commit/1231e40083719d6b452b83bb1fcc89b1e313af39))

### 🐛 Bug 修復

- Improve C++ term detection in page complexity analysis ([#478](https://github.com/cowcfj/save-to-notion/issues/478)) ([f60fbeb](https://github.com/cowcfj/save-to-notion/commit/f60fbebcd1b7d79a081372e7d7a101f01981e341))

## [2.66.3](https://github.com/cowcfj/save-to-notion/compare/v2.66.2...v2.66.3) (2026-05-09)

### 🐛 Bug 修復

- Improve OAuth error handling and messages ([#472](https://github.com/cowcfj/save-to-notion/issues/472)) ([1cc8a68](https://github.com/cowcfj/save-to-notion/commit/1cc8a684dcc52b9ca109b072c331bd2335cd9cee))

### 🧹 其他變更

- **deps-dev:** bump @babel/plugin-transform-modules-systemjs ([a8986a7](https://github.com/cowcfj/save-to-notion/commit/a8986a7fe61ce8e66399d90ede48dfd801608d86))
- **deps-dev:** bump @babel/plugin-transform-modules-systemjs from 7.29.0 to 7.29.4 ([#474](https://github.com/cowcfj/save-to-notion/issues/474)) ([a8986a7](https://github.com/cowcfj/save-to-notion/commit/a8986a7fe61ce8e66399d90ede48dfd801608d86))

## [2.66.2](https://github.com/cowcfj/save-to-notion/compare/v2.66.1...v2.66.2) (2026-05-03)

### 🐛 Bug 修復

- avoid Notion broken image from Patreon temporary URLs ([#470](https://github.com/cowcfj/save-to-notion/issues/470)) ([fe074db](https://github.com/cowcfj/save-to-notion/commit/fe074dbbc784562aa905c4002449097c7768130e))

### ♻️ 代碼重構

- align highlight key mutation/cleanup contracts and tighten alias write ([#468](https://github.com/cowcfj/save-to-notion/issues/468)) ([6180b67](https://github.com/cowcfj/save-to-notion/commit/6180b67ebb7e5e97a7fab1b9afd7ba1684bcb2e2))

## [2.66.1](https://github.com/cowcfj/save-to-notion/compare/v2.66.0...v2.66.1) (2026-05-02)

### 🐛 Bug 修復

- support camelCase for sourceInstallationId and sourceProfileId ([#466](https://github.com/cowcfj/save-to-notion/issues/466)) ([6a3d3dd](https://github.com/cowcfj/save-to-notion/commit/6a3d3dd304556d93d224b89612c11c005ab81e47))

## [2.66.0](https://github.com/cowcfj/save-to-notion/compare/v2.65.0...v2.66.0) (2026-05-01)

### ✨ 新功能

- update user profile fields to match API specifications ([#465](https://github.com/cowcfj/save-to-notion/issues/465)) ([a30ba23](https://github.com/cowcfj/save-to-notion/commit/a30ba23b69ba5fa8997abfbe77513a1d58f7032a))
- 調整設定按鈕樣式以改善佈局 ([3274a73](https://github.com/cowcfj/save-to-notion/commit/3274a73872edd41ee98ee39250e3fb66ba849278))

### 🧹 其他變更

- **deps-dev:** bump @babel/preset-env from 7.29.0 to 7.29.2 in the babel group ([#461](https://github.com/cowcfj/save-to-notion/issues/461)) ([e2f64d4](https://github.com/cowcfj/save-to-notion/commit/e2f64d47649c3468240b278d3edceced98da646f))
- **deps-dev:** bump @babel/preset-env in the babel group ([e2f64d4](https://github.com/cowcfj/save-to-notion/commit/e2f64d47649c3468240b278d3edceced98da646f))
- **deps-dev:** bump the linters group across 1 directory with 6 updates ([#460](https://github.com/cowcfj/save-to-notion/issues/460)) ([37f4ed3](https://github.com/cowcfj/save-to-notion/commit/37f4ed3ba97b47dac6ff7b3aa4663f7f2d862a06))
- **deps-dev:** bump the rollup group with 2 updates ([#462](https://github.com/cowcfj/save-to-notion/issues/462)) ([1a0f420](https://github.com/cowcfj/save-to-notion/commit/1a0f4204dc5649db18bc2f95faea1e9dcc8d25e0))

## [2.65.0](https://github.com/cowcfj/save-to-notion/compare/v2.64.0...v2.65.0) (2026-04-29)

### ✨ 新功能

- Improve UI accessibility and interaction ([#458](https://github.com/cowcfj/save-to-notion/issues/458)) ([18e8758](https://github.com/cowcfj/save-to-notion/commit/18e8758172f47fad96e75a9397c87733a507e76b))
- 調整使用手冊中的目錄順序與內容 ([1127e3e](https://github.com/cowcfj/save-to-notion/commit/1127e3e2b2ff5a96d204d041a7dad1b7c8e65680))

## [2.64.0](https://github.com/cowcfj/save-to-notion/compare/v2.63.0...v2.64.0) (2026-04-28)

### ✨ 新功能

- Add destination profile configuration service and related features ([#454](https://github.com/cowcfj/save-to-notion/issues/454)) ([29c50cb](https://github.com/cowcfj/save-to-notion/commit/29c50cb673acdd5afdd65830f4982512de153630))
- Improve UI for searchable data source selector and related components ([#456](https://github.com/cowcfj/save-to-notion/issues/456)) ([6e9de0a](https://github.com/cowcfj/save-to-notion/commit/6e9de0a468c56c05b8f765a24d8609befbc6c684))
- 更新 ESLint 配置以忽略臨時檔案 ([a26fd36](https://github.com/cowcfj/save-to-notion/commit/a26fd36f80321d0538db015928cb6a5fe295635a))

## [2.63.0](https://github.com/cowcfj/save-to-notion/compare/v2.62.0...v2.63.0) (2026-04-27)

### ✨ 新功能

- **drive-sync:** Enhance auto-sync trigger observability and alarm health checks ([#450](https://github.com/cowcfj/save-to-notion/issues/450)) ([352e39c](https://github.com/cowcfj/save-to-notion/commit/352e39ce8968212a392dcf76db59cfae1d55864f))
- Ensure stable Drive Sync identity and cleanup logic ([#453](https://github.com/cowcfj/save-to-notion/issues/453)) ([0a250a2](https://github.com/cowcfj/save-to-notion/commit/0a250a2008e8df212e77c118e7eedfa17906a874))
- Improve Google Drive cloud sync functionality ([#452](https://github.com/cowcfj/save-to-notion/issues/452)) ([aacad52](https://github.com/cowcfj/save-to-notion/commit/aacad5246cbd799c082371eb75434d609a1714c7))

## [2.62.0](https://github.com/cowcfj/save-to-notion/compare/v2.61.0...v2.62.0) (2026-04-27)

### ✨ 新功能

- **data-integrity:** enhance alias integrity and health reporting ([#448](https://github.com/cowcfj/save-to-notion/issues/448)) ([63a19c6](https://github.com/cowcfj/save-to-notion/commit/63a19c66d9c7708800c2466b15f45a059784eeaf))

## [2.61.0](https://github.com/cowcfj/save-to-notion/compare/v2.60.0...v2.61.0) (2026-04-26)

### ✨ 新功能

- Add Google account login functionality and UI updates ([#446](https://github.com/cowcfj/save-to-notion/issues/446)) ([74e7d5b](https://github.com/cowcfj/save-to-notion/commit/74e7d5b040443cd3b9a394b8d0c1b24020643e46))

## [2.60.0](https://github.com/cowcfj/save-to-notion/compare/v2.59.0...v2.60.0) (2026-04-26)

### ✨ 新功能

- Add initial delay option for Drive auto-sync scheduling ([#445](https://github.com/cowcfj/save-to-notion/issues/445)) ([74880e8](https://github.com/cowcfj/save-to-notion/commit/74880e8db09e5727f076a1780bd30a44149123ea))
- support transient failure to retain logged-in state ([#444](https://github.com/cowcfj/save-to-notion/issues/444)) ([8f2d04c](https://github.com/cowcfj/save-to-notion/commit/8f2d04c66bdd1d07682339c3c3590731a9fbe4b6))

### ♻️ 代碼重構

- 更新 README.md 以提供更清晰的配置目錄導覽 ([dc877a7](https://github.com/cowcfj/save-to-notion/commit/dc877a7930415b5573e7aaf5660b8233f22ae2a5))
- 移除過時的 env.example.js 及其測試檔案並更新打包腳本排除設定 ([c5b11ee](https://github.com/cowcfj/save-to-notion/commit/c5b11ee10db6a3c401813bd771f07fc5b1cdb729))

## [2.59.0](https://github.com/cowcfj/save-to-notion/compare/v2.58.1...v2.59.0) (2026-04-25)

### ✨ 新功能

- implement Phase 2 account session silent refresh lifecycle ([#442](https://github.com/cowcfj/save-to-notion/issues/442)) ([0d4c848](https://github.com/cowcfj/save-to-notion/commit/0d4c8486d3ea3cdd79ee5545f6fe1d67c1397121))
- 增加包裝擴展的本地測試功能 ([3176e73](https://github.com/cowcfj/save-to-notion/commit/3176e733169d61447a46f1693d80806361f10ea1))
- 增加本地測試擴展的更新功能 ([fdc4e2f](https://github.com/cowcfj/save-to-notion/commit/fdc4e2f9f9630eace7e6300761f9734c1e319bb6))
- 增加生產構建分析功能 ([b68fbdd](https://github.com/cowcfj/save-to-notion/commit/b68fbdd0f4637e6421a874a675984e29861b9e89))

## [2.58.1](https://github.com/cowcfj/save-to-notion/compare/v2.58.0...v2.58.1) (2026-04-24)

### 🐛 Bug 修復

- trigger release please ([b024f57](https://github.com/cowcfj/save-to-notion/commit/b024f572c9d4d3222e98904fc858e647fb701b75))
- trigger release please ([c0bc82a](https://github.com/cowcfj/save-to-notion/commit/c0bc82ab5d32e98719fa88215b2c7328b183c181))

### 🧹 其他變更

- 移除觸發釋出檔案 ([fc092f4](https://github.com/cowcfj/save-to-notion/commit/fc092f49aa7722287e364b05fd7dc0dbccc0cd1b))

## [2.58.0](https://github.com/cowcfj/save-to-notion/compare/v2.57.1...v2.58.0) (2026-04-24)

### ✨ 新功能

- Implement HighlightLookupResolver and migrate consumers ([#439](https://github.com/cowcfj/save-to-notion/issues/439)) ([2f1bf5f](https://github.com/cowcfj/save-to-notion/commit/2f1bf5fb7cd849e45a575bc4887085645f75a55a))

### 🐛 Bug 修復

- 修復高亮恢復的回歸問題 ([#438](https://github.com/cowcfj/save-to-notion/issues/438)) ([3e405d3](https://github.com/cowcfj/save-to-notion/commit/3e405d3973e645d6a783d432e32895c713d5768b))

### ♻️ 代碼重構

- remove obsolete OAuth callback and centralize error codes ([#435](https://github.com/cowcfj/save-to-notion/issues/435)) ([6fdb3a7](https://github.com/cowcfj/save-to-notion/commit/6fdb3a70b2a0e5261056375f8f6398d6fcabed22))
- Restructure state management and configuration modules ([#437](https://github.com/cowcfj/save-to-notion/issues/437)) ([85e8397](https://github.com/cowcfj/save-to-notion/commit/85e839722aeb8b76b658c6a7146f3413f9a5978a))

### 🧹 其他變更

- 更新 .gitignore 以排除 build.js 文件 ([557a19d](https://github.com/cowcfj/save-to-notion/commit/557a19dcde967e1eb085d04f50cb335cb0ea1d8e))

## [2.57.1](https://github.com/cowcfj/save-to-notion/compare/v2.57.0...v2.57.1) (2026-04-22)

### 🐛 Bug 修復

- fix URL truncation issue for numeric slugs in Next.js ([#433](https://github.com/cowcfj/save-to-notion/issues/433)) ([52fc416](https://github.com/cowcfj/save-to-notion/commit/52fc416929c6b9544b7246a7f0f49be0bb1f8868))

## [2.57.0](https://github.com/cowcfj/save-to-notion/compare/v2.56.2...v2.57.0) (2026-04-22)

### ✨ 新功能

- implement snapshot account isolation frontend warning and upload preflight ([#432](https://github.com/cowcfj/save-to-notion/issues/432)) ([db736dc](https://github.com/cowcfj/save-to-notion/commit/db736dce69e1536168d69ad775807f2fb5796ceb))
- Improve loading status display for Google Drive sync settings ([#430](https://github.com/cowcfj/save-to-notion/issues/430)) ([3b2b0e8](https://github.com/cowcfj/save-to-notion/commit/3b2b0e822f8c447b0ba02c25b051eb3fe95b97ed))

## [2.56.2](https://github.com/cowcfj/save-to-notion/compare/v2.56.1...v2.56.2) (2026-04-22)

### 🐛 Bug 修復

- force release please to detect changes ([8079787](https://github.com/cowcfj/save-to-notion/commit/8079787e7fa0dc3d0fb01e92250b12d7ab6549da))

## [2.56.1](https://github.com/cowcfj/save-to-notion/compare/v2.56.0...v2.56.1) (2026-04-21)

### 🐛 Bug 修復

- **build:** trigger release to include unreleased tools changes ([1ab1706](https://github.com/cowcfj/save-to-notion/commit/1ab1706de103841ffcb460df04de433d4beeede3))

## [2.56.0](https://github.com/cowcfj/save-to-notion/compare/v2.55.0...v2.56.0) (2026-04-21)

### ✨ 新功能

- add remote snapshot sync and UI fallback for drive sync ([#425](https://github.com/cowcfj/save-to-notion/issues/425)) ([f6f36d1](https://github.com/cowcfj/save-to-notion/commit/f6f36d1f36726a3006bd8c6948b46703d8ea29c5))
- Enhance Google Drive Sync and UI Improvements ([#424](https://github.com/cowcfj/save-to-notion/issues/424)) ([6312917](https://github.com/cowcfj/save-to-notion/commit/63129178a8081568203ee29ecd74a0532a8c7179))
- implement advanced features tab and account profile ([#422](https://github.com/cowcfj/save-to-notion/issues/422)) ([afcb14c](https://github.com/cowcfj/save-to-notion/commit/afcb14cdcaafa15b9484ec4964f168a0f30cf30f))
- Implement automatic synchronization for Drive ([#426](https://github.com/cowcfj/save-to-notion/issues/426)) ([a8d2083](https://github.com/cowcfj/save-to-notion/commit/a8d2083350841aad3e2249a20a67fcb816095f47))
- 更新 DriveClient 以支持手動審核 ([6312917](https://github.com/cowcfj/save-to-notion/commit/63129178a8081568203ee29ecd74a0532a8c7179))

### 🐛 Bug 修復

- resolve clearDriveDirty race condition with dirtyRevision ([#427](https://github.com/cowcfj/save-to-notion/issues/427)) ([0165dc0](https://github.com/cowcfj/save-to-notion/commit/0165dc07faf64a9b8b4998add111c9b3ec6b034f))
- 修正授權流程中的錯誤處理 ([6312917](https://github.com/cowcfj/save-to-notion/commit/63129178a8081568203ee29ecd74a0532a8c7179))

### ♻️ 代碼重構

- 新增共用樣式以改善 UI ([6312917](https://github.com/cowcfj/save-to-notion/commit/63129178a8081568203ee29ecd74a0532a8c7179))

### 🧪 測試

- 增加單元測試以覆蓋新功能 ([6312917](https://github.com/cowcfj/save-to-notion/commit/63129178a8081568203ee29ecd74a0532a8c7179))

## [2.55.0](https://github.com/cowcfj/save-to-notion/compare/v2.54.0...v2.55.0) (2026-04-18)

### ✨ 新功能

- Add backup data comparison and incremental import features ([#419](https://github.com/cowcfj/save-to-notion/issues/419)) ([2311ad5](https://github.com/cowcfj/save-to-notion/commit/2311ad5026675ab953d470599460180785388068))

## [2.54.0](https://github.com/cowcfj/save-to-notion/compare/v2.53.0...v2.54.0) (2026-04-17)

### ✨ 新功能

- Implement Cloudflare account integration and related features ([#417](https://github.com/cowcfj/save-to-notion/issues/417)) ([f3b9e46](https://github.com/cowcfj/save-to-notion/commit/f3b9e46417c11db3ba7be1038c8254e651057050))

## [2.53.0](https://github.com/cowcfj/save-to-notion/compare/v2.52.0...v2.53.0) (2026-04-16)

### ✨ 新功能

- 增加 OAuth 目標選擇提示及設定檢查 ([#416](https://github.com/cowcfj/save-to-notion/issues/416)) ([6fef8be](https://github.com/cowcfj/save-to-notion/commit/6fef8bed96e48840f59cedf8c2d744e3d2ba8d30))

### 🐛 Bug 修復

- 修正 OAuth 客戶端 ID 檢查邏輯，新增測試案例以驗證設定警告 ([703e0ac](https://github.com/cowcfj/save-to-notion/commit/703e0ac69d7a5fad42c775ae495b08419fedd84e))
- 修正 OAuth 流程中的環境變數提示與檢查 ([79a49ee](https://github.com/cowcfj/save-to-notion/commit/79a49eee8293b36a9ac2151560d18238504d526a))
- 修正 OAuth 流程中的環境變數提示與檢查 ([#415](https://github.com/cowcfj/save-to-notion/issues/415)) ([3d2c255](https://github.com/cowcfj/save-to-notion/commit/3d2c255a43053ead24003262f1196e5252ae6ed5))
- 修正清理狀態顯示元素為 &lt;output&gt; 標籤以改善可訪問性 ([680b076](https://github.com/cowcfj/save-to-notion/commit/680b076d42b24b1a0396d2b63a07dd742e5c89e8))

### 🧹 其他變更

- update env.example.js with new environment variable placeholders ([e98282e](https://github.com/cowcfj/save-to-notion/commit/e98282e24bb643b95ca7422e952c5d00a78d8bbc))

## [2.52.0](https://github.com/cowcfj/save-to-notion/compare/v2.51.0...v2.52.0) (2026-04-15)

### ✨ 新功能

- 新增清理狀態顯示功能 ([#413](https://github.com/cowcfj/save-to-notion/issues/413)) ([ecc1441](https://github.com/cowcfj/save-to-notion/commit/ecc1441e72182dd1436c3304a1b8c840506f3a8e))

### ♻️ 代碼重構

- UI 重構以對齊設計規範 ([#412](https://github.com/cowcfj/save-to-notion/issues/412)) ([473046e](https://github.com/cowcfj/save-to-notion/commit/473046ea9e58c838dcb934574715b74640b7060e))

### 🧹 其他變更

- update .gitignore to exclude unnecessary system and build files ([73cdb4a](https://github.com/cowcfj/save-to-notion/commit/73cdb4aba50d7cc1476a7a4d13e7ecb06926ffb1))

## [2.51.0](https://github.com/cowcfj/save-to-notion/compare/v2.50.1...v2.51.0) (2026-04-14)

### ✨ 新功能

- 新增 handlerUtils 模組以簡化代碼重複 ([#409](https://github.com/cowcfj/save-to-notion/issues/409)) ([d7ff837](https://github.com/cowcfj/save-to-notion/commit/d7ff8376c88c768cad7a858b586c35857be716fd))
- 新增圖片尺寸解析與收集指標功能 ([#408](https://github.com/cowcfj/save-to-notion/issues/408)) ([e84ab22](https://github.com/cowcfj/save-to-notion/commit/e84ab2246fc8d0c0a5864f1ac6018a085f12dbd8))
- 移除不再需要的測試文件 ([#404](https://github.com/cowcfj/save-to-notion/issues/404)) ([399d640](https://github.com/cowcfj/save-to-notion/commit/399d6404c703459a5a1c14c9a08f8169e37d9912))

### ♻️ 代碼重構

- 重構保存狀態管理與UI更新邏輯 ([#410](https://github.com/cowcfj/save-to-notion/issues/410)) ([887570a](https://github.com/cowcfj/save-to-notion/commit/887570ae34d7f9c31704220e21dcdf567c6646e4))

### 🧹 其他變更

- 移除不再需要的測試檔案並更新環境測試 ([#402](https://github.com/cowcfj/save-to-notion/issues/402)) ([8a03514](https://github.com/cowcfj/save-to-notion/commit/8a035140b603a10a3fe5859355527e26b6248a1f))

## [2.50.1](https://github.com/cowcfj/save-to-notion/compare/v2.50.0...v2.50.1) (2026-04-10)

### 🐛 Bug 修復

- fallback unsupported code block languages to 'plain text' ([#400](https://github.com/cowcfj/save-to-notion/issues/400)) ([150fa67](https://github.com/cowcfj/save-to-notion/commit/150fa67fa4f7f97533cc84c43a3c11011f27016f))

## [2.50.0](https://github.com/cowcfj/save-to-notion/compare/v2.49.0...v2.50.0) (2026-04-09)

### ✨ 新功能

- 優化 NotionService 的重試邏輯與刪除區塊的批次處理 ([#394](https://github.com/cowcfj/save-to-notion/issues/394)) ([d0d4645](https://github.com/cowcfj/save-to-notion/commit/d0d4645a2c6b69ba1cebd54e779ac1610ded4285))
- 增加測試用例以強化功能驗證 ([#397](https://github.com/cowcfj/save-to-notion/issues/397)) ([f3a5b0d](https://github.com/cowcfj/save-to-notion/commit/f3a5b0dd9879cc14bbe516ff861d666e8472c593))

### 🐛 Bug 修復

- 增加對 OAuth Token 刷新過程中的日誌記錄，提供更多的錯誤上下文。 ([d0d4645](https://github.com/cowcfj/save-to-notion/commit/d0d4645a2c6b69ba1cebd54e779ac1610ded4285))

### 🧪 測試

- improve test coverage for ErrorHandler and securityUtils ([#396](https://github.com/cowcfj/save-to-notion/issues/396)) ([68958bf](https://github.com/cowcfj/save-to-notion/commit/68958bf76b58b571a7a4efb1ffb215ea82fed7c7))

### 🧹 其他變更

- 移除不必要的測試檔案及更新測試案例 ([#398](https://github.com/cowcfj/save-to-notion/issues/398)) ([0998597](https://github.com/cowcfj/save-to-notion/commit/09985971dc3abaabba8edba9de3d9a4853e08923))

## [2.49.0](https://github.com/cowcfj/save-to-notion/compare/v2.48.3...v2.49.0) (2026-04-08)

### ✨ 新功能

- Add start highlight button in side panel ([#389](https://github.com/cowcfj/save-to-notion/issues/389)) ([92fa6b4](https://github.com/cowcfj/save-to-notion/commit/92fa6b478fb1e5b03fe133a25482a7a44577dc1e))

### 🐛 Bug 修復

- normalize content bridge title block shape ([#393](https://github.com/cowcfj/save-to-notion/issues/393)) ([2fc342e](https://github.com/cowcfj/save-to-notion/commit/2fc342e6d079cd936612bad7ee2cdc875f46e045))
- preserve inline whitespace in dom converter ([#391](https://github.com/cowcfj/save-to-notion/issues/391)) ([c2a42dc](https://github.com/cowcfj/save-to-notion/commit/c2a42dc51adc75e1e43236ab1578df123ce6e7e3))
- 優先使用當前路由數據作為 Next.js 路由回退 ([#392](https://github.com/cowcfj/save-to-notion/issues/392)) ([7999a61](https://github.com/cowcfj/save-to-notion/commit/7999a61d08a550f740fd312e81fea61504913fa8))

## [2.48.3](https://github.com/cowcfj/save-to-notion/compare/v2.48.2...v2.48.3) (2026-04-06)

### ♻️ 代碼重構

- **highlighter:** for improved modularity and async handling ([#387](https://github.com/cowcfj/save-to-notion/issues/387)) ([d62a9ff](https://github.com/cowcfj/save-to-notion/commit/d62a9ff752fa8802676a345949d358375c391824))
- **HighlightStorageGateway:** 將重試次數與延遲時間提取至常數，並新增 sanitizeHighlightStorageKeyForLogging 函數以改善日誌記錄 ([f520b52](https://github.com/cowcfj/save-to-notion/commit/f520b522de2ff6c7605aec36459704ae5922ee1d))
- **package.json:** 移除不必要的 build:highlighter 腳本 ([9b92be9](https://github.com/cowcfj/save-to-notion/commit/9b92be91193858730fb917ea4662c7d60188f70a))
- Rename StorageUtil to HighlightStorageGateway ([#388](https://github.com/cowcfj/save-to-notion/issues/388)) ([f520b52](https://github.com/cowcfj/save-to-notion/commit/f520b522de2ff6c7605aec36459704ae5922ee1d))
- **sidepanel:** 重構並分離 UI 與業務邏輯層 ([#385](https://github.com/cowcfj/save-to-notion/issues/385)) ([16c73f8](https://github.com/cowcfj/save-to-notion/commit/16c73f8341f0db252f627d5d0c33cccd49a85bde))

### 🧪 測試

- **HighlightStorageGateway:** 增加 debugListAllKeys 測試，確保輸出脫敏鍵與聚合統計 ([f520b52](https://github.com/cowcfj/save-to-notion/commit/f520b522de2ff6c7605aec36459704ae5922ee1d))

## [2.48.2](https://github.com/cowcfj/save-to-notion/compare/v2.48.1...v2.48.2) (2026-04-04)

### 🐛 Bug 修復

- 修復 Substack/Cloudinary CDN 圖片 URL 的編碼問題 ([#383](https://github.com/cowcfj/save-to-notion/issues/383)) ([2f55eeb](https://github.com/cowcfj/save-to-notion/commit/2f55eeb072c72217e1558bba59dd428750d80d40))

### ♻️ 代碼重構

- Improve code review suggestions and logging logic ([#384](https://github.com/cowcfj/save-to-notion/issues/384)) ([a611736](https://github.com/cowcfj/save-to-notion/commit/a6117364ea775d08791996a504799e61ce069d78))

### 🧹 其他變更

- **deps-dev:** bump serialize-javascript from 7.0.4 to 7.0.5 ([#378](https://github.com/cowcfj/save-to-notion/issues/378)) ([a3a209e](https://github.com/cowcfj/save-to-notion/commit/a3a209e8ec9d4a2043443bfa9b75d82c888d28f4))
- **deps-dev:** bump the linters group with 6 updates ([#379](https://github.com/cowcfj/save-to-notion/issues/379)) ([17da33b](https://github.com/cowcfj/save-to-notion/commit/17da33b27b9c1790aa4956ff1e56412580996c24))
- **deps:** bump picomatch ([#377](https://github.com/cowcfj/save-to-notion/issues/377)) ([3f71932](https://github.com/cowcfj/save-to-notion/commit/3f719329e12ab30904e4b65c03622c4a1d77fd81))

## [2.48.1](https://github.com/cowcfj/save-to-notion/compare/v2.48.0...v2.48.1) (2026-03-24)

### 🐛 Bug 修復

- **BlockBuilder:** 引入 MIN_SPLIT_RATIO 常數以改善文本分割邏輯 ([d6be17b](https://github.com/cowcfj/save-to-notion/commit/d6be17b9aa89369bf5d81a7a2b03fbd9cc6a0e89))
- 統一時間格式及修正安全性導入 ([#376](https://github.com/cowcfj/save-to-notion/issues/376)) ([d6be17b](https://github.com/cowcfj/save-to-notion/commit/d6be17b9aa89369bf5d81a7a2b03fbd9cc6a0e89))

### ♻️ 代碼重構

- 簡化更新通知邏輯與樣式 ([#374](https://github.com/cowcfj/save-to-notion/issues/374)) ([b2d5824](https://github.com/cowcfj/save-to-notion/commit/b2d582414d37ed228279c88be0262b0e233cf3b6))

### 🧪 測試

- **BlockBuilder:** 增加測試以確保 maxLength 小於等於 0 時安全回退 ([d6be17b](https://github.com/cowcfj/save-to-notion/commit/d6be17b9aa89369bf5d81a7a2b03fbd9cc6a0e89))

## [2.48.0](https://github.com/cowcfj/save-to-notion/compare/v2.47.2...v2.48.0) (2026-03-23)

### ✨ 新功能

- 增加內部自癒處理的日誌記錄與測試 ([#371](https://github.com/cowcfj/save-to-notion/issues/371)) ([898b822](https://github.com/cowcfj/save-to-notion/commit/898b822a444f93a8bab44ef3c0e080db52de92e4))
- 新增清除標註功能 ([#360](https://github.com/cowcfj/save-to-notion/issues/360)) ([536e7d8](https://github.com/cowcfj/save-to-notion/commit/536e7d8f61909ef71333669ddde9657db1c8a94b))
- 更新 TabService 的刪除確認邏輯 ([#366](https://github.com/cowcfj/save-to-notion/issues/366)) ([9c447f6](https://github.com/cowcfj/save-to-notion/commit/9c447f636d0d956a3eb53039620443e5c26888f5))

### 🐛 Bug 修復

- 強化日誌記錄中的敏感資訊處理 ([#365](https://github.com/cowcfj/save-to-notion/issues/365)) ([2b215e4](https://github.com/cowcfj/save-to-notion/commit/2b215e4451cd10bc92d8678a3b176d3d168305e5))
- 改善錯誤日誌可讀性並消除重複報錯 ([#373](https://github.com/cowcfj/save-to-notion/issues/373)) ([969c173](https://github.com/cowcfj/save-to-notion/commit/969c17353d8a7ed7a9a66792eb5dfc8f2cf8a84a))
- 新增可重試的標註同步錯誤訊息處理 ([#369](https://github.com/cowcfj/save-to-notion/issues/369)) ([e9ce063](https://github.com/cowcfj/save-to-notion/commit/e9ce06335a3c0b2891d7fa8c5f05f4f361094c67))
- 新增可重試的清除 Notion 狀態邏輯 ([#370](https://github.com/cowcfj/save-to-notion/issues/370)) ([1312bb4](https://github.com/cowcfj/save-to-notion/commit/1312bb430bcd1853121f75613420d92b62a76ae7))
- 更新內容提取狀態處理與日誌記錄 ([#362](https://github.com/cowcfj/save-to-notion/issues/362)) ([8cdbaa3](https://github.com/cowcfj/save-to-notion/commit/8cdbaa30d5f0d3684d6364d2eb01e169acafa07e))
- 更新標記區塊刪除邏輯以處理部分失敗情況並回傳可重試錯誤 ([#368](https://github.com/cowcfj/save-to-notion/issues/368)) ([1829b5f](https://github.com/cowcfj/save-to-notion/commit/1829b5fb75f2860f6104a99fafa78c40dcc3620e))
- 更新標註同步邏輯以處理遠端頁面刪除確認 ([#367](https://github.com/cowcfj/save-to-notion/issues/367)) ([e383f68](https://github.com/cowcfj/save-to-notion/commit/e383f68c24007c42b20b403830f1c9270e19dd4a))
- 更新連續不存在確認邏輯以支持時間窗內的清理 ([#363](https://github.com/cowcfj/save-to-notion/issues/363)) ([501b3d4](https://github.com/cowcfj/save-to-notion/commit/501b3d4fc8bccb4a2361ea3c33463e8b79f2b4dd))
- 處理遠端頁面刪除時的同步邏輯 ([#364](https://github.com/cowcfj/save-to-notion/issues/364)) ([83b63f5](https://github.com/cowcfj/save-to-notion/commit/83b63f5f53c4df02c097ca1bf35700189d427d83))

## [2.47.2](https://github.com/cowcfj/save-to-notion/compare/v2.47.1...v2.47.2) (2026-03-21)

### 🐛 Bug 修復

- 更新設定檢查與模組導入鏈驗證 ([#358](https://github.com/cowcfj/save-to-notion/issues/358)) ([14b8cbd](https://github.com/cowcfj/save-to-notion/commit/14b8cbddf041a8f5ef5d0e3d17ebb140f3316402))

### 🧹 其他變更

- 移除 package-extension.sh 中不必要的 config/extraction.js 排除 ([14b8cbd](https://github.com/cowcfj/save-to-notion/commit/14b8cbddf041a8f5ef5d0e3d17ebb140f3316402))

## [2.47.1](https://github.com/cowcfj/save-to-notion/compare/v2.47.0...v2.47.1) (2026-03-20)

### 🐛 Bug 修復

- 同步日誌脫敏追蹤參數至 LogSanitizer.js ([#356](https://github.com/cowcfj/save-to-notion/issues/356)) ([6d6e453](https://github.com/cowcfj/save-to-notion/commit/6d6e453489fec3377075560e79ae19277e84917f))

## [2.47.0](https://github.com/cowcfj/save-to-notion/compare/v2.46.0...v2.47.0) (2026-03-20)

### ✨ 新功能

- 支援 OSS/PROD 環境分離 ([#352](https://github.com/cowcfj/save-to-notion/issues/352)) ([7a452d4](https://github.com/cowcfj/save-to-notion/commit/7a452d406fdcadf5eb5ae5351bfa8293a7eb59bb))
- 新增 Cloudflare Worker 範例以支援 Notion OAuth 代理 ([279f26b](https://github.com/cowcfj/save-to-notion/commit/279f26be08d117c443bb47229c3fcf2c0c077667))

### 🐛 Bug 修復

- 更新資料來源鍵的清除邏輯以確保本地與同步儲存的隔離 ([#355](https://github.com/cowcfj/save-to-notion/issues/355)) ([deeb82b](https://github.com/cowcfj/save-to-notion/commit/deeb82b4c5d1cabf15d9f9f036b3d5a63a353bae))
- 移除標註顏色選項中的紫色 ([91b7aed](https://github.com/cowcfj/save-to-notion/commit/91b7aed70597f85c8634bd042ea6b94e4e3e4d1d))

### ♻️ 代碼重構

- Split constants.js into multiple modules ([#350](https://github.com/cowcfj/save-to-notion/issues/350)) ([a07d816](https://github.com/cowcfj/save-to-notion/commit/a07d816c435696dc8b1abcf241a864bef43616dd))

### 🧹 其他變更

- **deps-dev:** bump flatted from 3.3.3 to 3.4.2 ([#353](https://github.com/cowcfj/save-to-notion/issues/353)) ([1092f14](https://github.com/cowcfj/save-to-notion/commit/1092f14ad519db0dc2cabad385e89e800290188a))
- **deps:** bump undici from 7.22.0 to 7.24.5 ([#354](https://github.com/cowcfj/save-to-notion/issues/354)) ([55d2f27](https://github.com/cowcfj/save-to-notion/commit/55d2f27f68ed507637397171cc0ae6f3c0b0e8be))
- Update project license from MIT to GPL-3.0. ([b369854](https://github.com/cowcfj/save-to-notion/commit/b3698549d32fbc34a072760f4b15e5bd667d2b93))

## [2.46.0](https://github.com/cowcfj/save-to-notion/compare/v2.45.0...v2.46.0) (2026-03-14)

### ✨ 新功能

- 實作原文內容標註顏色同步功能 ([#343](https://github.com/cowcfj/save-to-notion/issues/343)) ([1fcf6c1](https://github.com/cowcfj/save-to-notion/commit/1fcf6c1ccf4e56b233495e659c8ebfdbc578fdf2))
- 提取 HK01 SPA 導航文章數據並修正錯誤處理 ([#349](https://github.com/cowcfj/save-to-notion/issues/349)) ([6f7c8d1](https://github.com/cowcfj/save-to-notion/commit/6f7c8d1cdb563b13c1193af1247fe97f813d62dc))

### 🐛 Bug 修復

- 將 docs 目錄加入排除路徑並隱藏文檔更新部分 ([bf0e842](https://github.com/cowcfj/save-to-notion/commit/bf0e84244926b25c08bfc2a007afbcc6a307d544))
- 將保存目標設定從 sync 移至 local 儲存 ([#347](https://github.com/cowcfj/save-to-notion/issues/347)) ([fcfa841](https://github.com/cowcfj/save-to-notion/commit/fcfa8419c8a8adce5f1c25493062f072ab2603e4))

### 🧹 其他變更

- Update license from MIT to GPLv3. ([34f4cec](https://github.com/cowcfj/save-to-notion/commit/34f4cec72c2e294c0d94599516c3f10d4e034598))

## [2.45.0](https://github.com/cowcfj/save-to-notion/compare/v2.44.0...v2.45.0) (2026-03-10)

### ✨ 新功能

- add agent type to agent configuration and class with a default value ([16a6f0c](https://github.com/cowcfj/save-to-notion/commit/16a6f0c01dfaad9010299eda3698b2a928ef1d92))
- 新增網域專屬清洗規則 ([#341](https://github.com/cowcfj/save-to-notion/issues/341)) ([e91bb6f](https://github.com/cowcfj/save-to-notion/commit/e91bb6fb6a0e2e59344a6e54c923b0be2f8785c9))

### 📝 文檔更新

- Update AGENTS documentation and gitignore rules. ([de9b1e4](https://github.com/cowcfj/save-to-notion/commit/de9b1e40b055b26c7127952f003b8de22400848c))

### 🧹 其他變更

- Add new patterns to .gitignore. ([75c80b0](https://github.com/cowcfj/save-to-notion/commit/75c80b0f8a962e91f9d970b55a71ddd01cae5dba))
- update ignored patterns in .gitignore ([8b44d91](https://github.com/cowcfj/save-to-notion/commit/8b44d9168d02a05f6471fffa3218a08ae7e5ff20))

## [2.44.0](https://github.com/cowcfj/save-to-notion/compare/v2.43.2...v2.44.0) (2026-03-08)

### ✨ 新功能

- 支援 BBC 文章提取及品質門檻回退機制 ([#339](https://github.com/cowcfj/save-to-notion/issues/339)) ([2b2d3f0](https://github.com/cowcfj/save-to-notion/commit/2b2d3f0345ebff26eca98ec0d0ce726c16d56ec6))

### 👷 建置與 CI

- **deps-dev:** bump @rollup/plugin-terser from 0.4.4 to 1.0.0 ([#337](https://github.com/cowcfj/save-to-notion/issues/337)) ([7caa7ff](https://github.com/cowcfj/save-to-notion/commit/7caa7ffec4ab6fa328fb4c693da941a29b3edad4))

## [2.43.2](https://github.com/cowcfj/save-to-notion/compare/v2.43.1...v2.43.2) (2026-03-07)

### 🐛 Bug 修復

- 修正 release-please 觸發機制並包含先前跳過的變更 ([#334](https://github.com/cowcfj/save-to-notion/issues/334)) ([48550f4](https://github.com/cowcfj/save-to-notion/commit/48550f432a59d0f8f55e84e38908a1391798398c))

## [2.43.1](https://github.com/cowcfj/save-to-notion/compare/v2.43.0...v2.43.1) (2026-03-07)

### 🐛 Bug 修復

- trigger release for storage management refactoring ([#332](https://github.com/cowcfj/save-to-notion/issues/332)) ([ad8c703](https://github.com/cowcfj/save-to-notion/commit/ad8c7033aaafe6616317bdc57e11d2b5f163d8e9))

## [2.43.0](https://github.com/cowcfj/save-to-notion/compare/v2.42.0...v2.43.0) (2026-03-06)

### ✨ 新功能

- 增加 OAuth 刷新流程中的 refresh_proof 支援 ([#329](https://github.com/cowcfj/save-to-notion/issues/329)) ([30ce878](https://github.com/cowcfj/save-to-notion/commit/30ce8789fca40debb15da0944106d46e2ee5f1f4))

### 🧹 其他變更

- 移除報告撰寫標準指南的連結 ([aca681b](https://github.com/cowcfj/save-to-notion/commit/aca681b49e08d28e43d20a06d7a224c91f258e46))

## [2.42.0](https://github.com/cowcfj/save-to-notion/compare/v2.41.0...v2.42.0) (2026-03-06)

### ✨ 新功能

- 更新 OAuth 模式下的 API Key 驗證邏輯 ([#327](https://github.com/cowcfj/save-to-notion/issues/327)) ([da111c4](https://github.com/cowcfj/save-to-notion/commit/da111c4a39c935b7557c393fb40aeffea82b00c3))

## [2.41.0](https://github.com/cowcfj/save-to-notion/compare/v2.40.0...v2.41.0) (2026-03-04)

### ✨ 新功能

- **NotionService:** 增強 API 調用的重試邏輯 ([435201d](https://github.com/cowcfj/save-to-notion/commit/435201d3c9742cbc2722873c64addb28155d9b1f))
- 新增專案特定的代碼審查規則與檢查清單 ([7bb34d4](https://github.com/cowcfj/save-to-notion/commit/7bb34d419e614f032746f6261d810384bfa90684))
- 新增專案特定的除錯規則與檢查清單 ([d7781ec](https://github.com/cowcfj/save-to-notion/commit/d7781ece5093b7b916d20260b50547390ad42d61))

### 🐛 Bug 修復

- Improve TabService migration robustness and backward compatibility ([#317](https://github.com/cowcfj/save-to-notion/issues/317)) ([daba6aa](https://github.com/cowcfj/save-to-notion/commit/daba6aa208155a9eadcfffd1a2d002d725eb737e))
- **notionAuth:** 增加 OAuth 令牌刷新時的錯誤處理 ([435201d](https://github.com/cowcfj/save-to-notion/commit/435201d3c9742cbc2722873c64addb28155d9b1f))
- 修正 PING 請求錯誤處理及穩定性遷移邏輯 ([#320](https://github.com/cowcfj/save-to-notion/issues/320)) ([5e68c31](https://github.com/cowcfj/save-to-notion/commit/5e68c31ef7be4a67719a6ffe11e7a285bbaba190))
- 修正 URL 編碼邏輯以避免雙重編碼問題 ([#322](https://github.com/cowcfj/save-to-notion/issues/322)) ([c6430ce](https://github.com/cowcfj/save-to-notion/commit/c6430ce9f357d58fc1bc8725efb1c89c1dbcdf10))
- 增加重試機制以避免儲存競態條件 ([#321](https://github.com/cowcfj/save-to-notion/issues/321)) ([ff25e05](https://github.com/cowcfj/save-to-notion/commit/ff25e05923b4a5a7fad31ad4e16da0bd5445e621))

### 📝 文檔更新

- **.agent:** link testing rules and QA skill to shared mocks directory ([2525c1f](https://github.com/cowcfj/save-to-notion/commit/2525c1f248d95317decc2cad1b819e679d2f26b3))
- **.agent:** refactor chrome-patterns trigger to invoke extension-expert and load json schemas ([8ddb447](https://github.com/cowcfj/save-to-notion/commit/8ddb4477a9e1bfee79e7fb0c6529000a026c0ad5))
- **.agent:** remove redundant project_context.md as docs/ serves this purpose ([93a30fe](https://github.com/cowcfj/save-to-notion/commit/93a30fe9818118e06d8ad906300f98f4843e528a))
- **.agent:** remove remaining notion-qa conceptual terminology ([19df411](https://github.com/cowcfj/save-to-notion/commit/19df4118bb5d04f4295dbef0581addf6f1254503))
- **.agent:** retire notion-qa skill and migrate test data schema ([2f2782c](https://github.com/cowcfj/save-to-notion/commit/2f2782c743684639dfdb5e0d5f5f506d79890b09))
- **.agents:** add architecture trigger rule to prompt ADR evaluation ([265e605](https://github.com/cowcfj/save-to-notion/commit/265e60517f7be9a2021d3f6a82287688ed50365e))
- **.agent:** update extension skill reference to browser-extension-builder ([d5f0fc1](https://github.com/cowcfj/save-to-notion/commit/d5f0fc176a1453e86ae8a3720c980dbb0e237c27))
- **agents:** add receiving-code-review to shared skills ([b690df8](https://github.com/cowcfj/save-to-notion/commit/b690df8910f9a588e853bd034391b734198990b8))
- **agents:** update testing skills references ([54d8cb5](https://github.com/cowcfj/save-to-notion/commit/54d8cb5c730fdd8eaa39bc4f2c54a3bee06b494f))
- **api:** refactor notion-api trigger and guide into hub architecture ([27164cb](https://github.com/cowcfj/save-to-notion/commit/27164cb1e49c59c7bd18b71228cdf51356e269ed))
- formalize Architecture Decision Records (ADR) workflow ([0f2ecfd](https://github.com/cowcfj/save-to-notion/commit/0f2ecfda989a5b468eae88a90a9e1b875e8b0592))
- remove manual build instructions from debugging guide ([12a7d2f](https://github.com/cowcfj/save-to-notion/commit/12a7d2fbee65db55214576109df7d5a5c36d2b2f))
- remove outdated AI tool name distinctions from guides ([e58a318](https://github.com/cowcfj/save-to-notion/commit/e58a318d73165c30c883290a14eec49c9582f42f))
- **security:** integrate security-review skill, centralize rules, and refactor guide to hub ([d140381](https://github.com/cowcfj/save-to-notion/commit/d140381337723ed186a3aefc21e4349eafe7a2e8))
- strictly forbid AI agents from force-adding ignored internal directories to Git ([9b6d22d](https://github.com/cowcfj/save-to-notion/commit/9b6d22ddf0e155a8d7cfd8bff9ce1d834efe9c68))
- **testing:** centralize testing rules and refactor guide to hub ([d6b02a1](https://github.com/cowcfj/save-to-notion/commit/d6b02a145e1bd5217ee64571b9a84e53abdef0e1))

### ♻️ 代碼重構

- **StorageUtil:** 移除未被調用的 \_loadFromChromeStorage 死代碼 ([#323](https://github.com/cowcfj/save-to-notion/issues/323)) ([37b1a91](https://github.com/cowcfj/save-to-notion/commit/37b1a9139a1b22c5c044ecf0f955389ea68a3dc8))
- 更新 PR 模板以強制使用標準化描述結構 ([c16faf0](https://github.com/cowcfj/save-to-notion/commit/c16faf09745ea662d7291a81225e49307b4c1f7a))

### 🧪 測試

- **AuthManager:** 增加單元測試以驗證初始化行為 ([435201d](https://github.com/cowcfj/save-to-notion/commit/435201d3c9742cbc2722873c64addb28155d9b1f))
- **notionAuth:** 增加對 OAuth 令牌刷新邏輯的測試 ([435201d](https://github.com/cowcfj/save-to-notion/commit/435201d3c9742cbc2722873c64addb28155d9b1f))
- **NotionService:** 增加對 API 重試邏輯的測試 ([435201d](https://github.com/cowcfj/save-to-notion/commit/435201d3c9742cbc2722873c64addb28155d9b1f))

### 🧹 其他變更

- move linter_rules to knowledge base for strict adherence ([e418ed5](https://github.com/cowcfj/save-to-notion/commit/e418ed5c880b13cbea68d9cc3149814ea8ff2807))
- remove auto-created security-review skill (user will install manually) ([b2a8064](https://github.com/cowcfj/save-to-notion/commit/b2a8064871b46922176b5a0f21ca0f8b4f76c347))
- rename .agent directory to .agents to align with global tools like skilldeck ([6e08b20](https://github.com/cowcfj/save-to-notion/commit/6e08b205d4d67433c6e6deb34791b636ccdefb2d))
- untrack internal docs and rules ignored by gitignore ([26fd609](https://github.com/cowcfj/save-to-notion/commit/26fd60918fe33bc70455bf1d4e5ffca535bd9f83))
- 刪除不再使用的 skills-lock.json 檔案 ([4e08337](https://github.com/cowcfj/save-to-notion/commit/4e083373b3e0a2d29ed83f73063c87a3d0bf08cf))
- 更新 .gitignore 以排除 \*\_report.json 文件 ([f9c4bd8](https://github.com/cowcfj/save-to-notion/commit/f9c4bd8865c19b72e3564ba2e1ad294fda0f56d5))
- 更新 .gitignore 以排除不必要的文檔和舊版本 ([17dc529](https://github.com/cowcfj/save-to-notion/commit/17dc5292346f5f9592a81afd71232eb0dfd5fbb7))
- 更新 ESLint 配置以減少警告並新增報告腳本 ([#324](https://github.com/cowcfj/save-to-notion/issues/324)) ([f2f4d17](https://github.com/cowcfj/save-to-notion/commit/f2f4d1724ea5bcb4e1dfbe5f83cef6fd6089ec0d))

## [2.40.0](https://github.com/cowcfj/save-to-notion/compare/v2.39.0...v2.40.0) (2026-03-02)

### ✨ 新功能

- 新增 context-driven-development 和 git-commit 技能文檔 ([32c8f22](https://github.com/cowcfj/save-to-notion/commit/32c8f2234423b05e7896a8c2e1a2949d427215f0))

### 🐛 Bug 修復

- **P5:** popup.js 將阻塞性 alert() 改為 setStatus() 非阻塞錯誤提示 ([#316](https://github.com/cowcfj/save-to-notion/issues/316)) ([1dc52b9](https://github.com/cowcfj/save-to-notion/commit/1dc52b9cba810934045394b5128ec3f413978bd8))

### 📝 文檔更新

- 更新代理規範文件。 ([ec61797](https://github.com/cowcfj/save-to-notion/commit/ec617978bc3ed8997967ad33512dc3d12f9d6c37))

### ♻️ 代碼重構

- **P1:** saveHandlers 提取共用保存流程，消除重複代碼 ([#312](https://github.com/cowcfj/save-to-notion/issues/312)) ([f28baeb](https://github.com/cowcfj/save-to-notion/commit/f28baebc448bf540a7da815c16d7c8ed8a636dc3))

### ⚡ 效能優化

- **P2:** StorageService 效能改進，防重複升級與全量讀取優化 ([#313](https://github.com/cowcfj/save-to-notion/issues/313)) ([0a10376](https://github.com/cowcfj/save-to-notion/commit/0a10376e1617c6eb2cbe1c958b2478403b403822))
- **P3:** 移除 InjectionService 的 fetch HEAD 探測 ([#315](https://github.com/cowcfj/save-to-notion/issues/315)) ([43cadfc](https://github.com/cowcfj/save-to-notion/commit/43cadfcc99ff94717feabe315fdd754c456b3cc6))

### 🧹 其他變更

- **deps-dev:** bump jsdom from 27.4.0 to 28.1.0 ([#309](https://github.com/cowcfj/save-to-notion/issues/309)) ([a188609](https://github.com/cowcfj/save-to-notion/commit/a18860923c7de21a7bb51200398dd10bfdf84a5f))
- **deps-dev:** bump lint-staged from 16.2.7 to 16.3.0 ([#310](https://github.com/cowcfj/save-to-notion/issues/310)) ([d5f0895](https://github.com/cowcfj/save-to-notion/commit/d5f0895f993cb46b0072ff6f47ad2a657ef78f2e))
- **git:** untrack .agents/skills ([70a15f2](https://github.com/cowcfj/save-to-notion/commit/70a15f2f1e7df4c254f27cc0778de292afc14210))

## [2.39.0](https://github.com/cowcfj/save-to-notion/compare/v2.38.1...v2.39.0) (2026-02-28)

### ✨ 新功能

- **coverage:** 更新 Jest 覆蓋率配置與合併腳本 ([b9572f6](https://github.com/cowcfj/save-to-notion/commit/b9572f618f3eb6f22b5da2f1c97f96fa4cb5d1e8))

### 🧹 其他變更

- archive .deepsource.toml, .serenaignore and .serena, remove from git tracking ([2aa41b1](https://github.com/cowcfj/save-to-notion/commit/2aa41b14a180daed6269760eb0caa4c05764eccc))
- **deps-dev:** bump @playwright/test ([929ae7e](https://github.com/cowcfj/save-to-notion/commit/929ae7e81248ef59e5a1bbdf7606609eefdc253b))
- **deps-dev:** bump @playwright/test from 1.58.1 to 1.58.2 in the testing group across 1 directory ([#307](https://github.com/cowcfj/save-to-notion/issues/307)) ([929ae7e](https://github.com/cowcfj/save-to-notion/commit/929ae7e81248ef59e5a1bbdf7606609eefdc253b))
- **deps:** remove unused devDependencies (puppeteer, jest-junit, baseline-browser-mapping) ([fa41c9e](https://github.com/cowcfj/save-to-notion/commit/fa41c9e0041a70fed8f8369f87b5ade318ddb023))

## [2.38.1](https://github.com/cowcfj/save-to-notion/compare/v2.38.0...v2.38.1) (2026-02-27)

### 🐛 Bug 修復

- 強化 minimatch 安全性及更新 GitHub Actions 版本 ([#300](https://github.com/cowcfj/save-to-notion/issues/300)) ([fab33ef](https://github.com/cowcfj/save-to-notion/commit/fab33ef57b7b224ff2f2ba9b3aa76c1082b3d21f))
- 更新 minimatch 版本以修復安全性問題，調整 GitHub Actions 設定 ([5d84032](https://github.com/cowcfj/save-to-notion/commit/5d840326340490fe64534c69b2f1dd1b2651d3b6))

### 🧹 其他變更

- **deps:** bump @notionhq/client from 5.9.0 to 5.11.0 ([#304](https://github.com/cowcfj/save-to-notion/issues/304)) ([6765e4d](https://github.com/cowcfj/save-to-notion/commit/6765e4d48bceb89669320edd600218395c876f1f))

## [2.38.0](https://github.com/cowcfj/save-to-notion/compare/v2.37.1...v2.38.0) (2026-02-27)

### ✨ 新功能

- 增加穩定 URL 的遷移邏輯與重構處理 ([#297](https://github.com/cowcfj/save-to-notion/issues/297)) ([4f7b6ce](https://github.com/cowcfj/save-to-notion/commit/4f7b6cef759009f28d9fae2acd159ef6c51c2c3f))

## [2.37.1](https://github.com/cowcfj/save-to-notion/compare/v2.37.0...v2.37.1) (2026-02-26)

### ♻️ 代碼重構

- Consolidate migration logic into MigrationService ([#295](https://github.com/cowcfj/save-to-notion/issues/295)) ([48fd358](https://github.com/cowcfj/save-to-notion/commit/48fd35850b25167390a202b9328cc08b6150c90f))

## [2.37.0](https://github.com/cowcfj/save-to-notion/compare/v2.36.3...v2.37.0) (2026-02-26)

### ✨ 新功能

- **LogSanitizer:** 增加敏感 query 參數遮蔽功能 ([2b0bb96](https://github.com/cowcfj/save-to-notion/commit/2b0bb9602390814a223fad1bea0a9b1f5bacf147))
- **sidepanel:** 新增 partial 刪除邏輯，優化 metadata 更新 ([2b0bb96](https://github.com/cowcfj/save-to-notion/commit/2b0bb9602390814a223fad1bea0a9b1f5bacf147))
- **StorageService:** 使用 stableUrl 觸發升級，確保正確寫入 key ([2b0bb96](https://github.com/cowcfj/save-to-notion/commit/2b0bb9602390814a223fad1bea0a9b1f5bacf147))
- **StorageUtil:** 優化讀取現有資料的邏輯，保留 metadata ([2b0bb96](https://github.com/cowcfj/save-to-notion/commit/2b0bb9602390814a223fad1bea0a9b1f5bacf147))
- **StorageUtil:** 更新資料格式處理邏輯，區分 null 和空陣列 ([2b0bb96](https://github.com/cowcfj/save-to-notion/commit/2b0bb9602390814a223fad1bea0a9b1f5bacf147))
- 支援新標註結構的頁面條目管理 ([#286](https://github.com/cowcfj/save-to-notion/issues/286)) ([2b0bb96](https://github.com/cowcfj/save-to-notion/commit/2b0bb9602390814a223fad1bea0a9b1f5bacf147))

### 🐛 Bug 修復

- **highlighter:** 更新工具欄以考慮高亮變更 ([2b0bb96](https://github.com/cowcfj/save-to-notion/commit/2b0bb9602390814a223fad1bea0a9b1f5bacf147))
- **sidepanel:** 修正 highlights 的處理邏輯，確保不會因為 undefined 而導致錯誤 ([2b0bb96](https://github.com/cowcfj/save-to-notion/commit/2b0bb9602390814a223fad1bea0a9b1f5bacf147))
- **storage:** 改進舊資料刪除的錯誤處理 ([2b0bb96](https://github.com/cowcfj/save-to-notion/commit/2b0bb9602390814a223fad1bea0a9b1f5bacf147))

### ♻️ 代碼重構

- **content:** 改進快取事件處理 ([2b0bb96](https://github.com/cowcfj/save-to-notion/commit/2b0bb9602390814a223fad1bea0a9b1f5bacf147))
- **log:** 將追蹤參數從 constants 引入以避免循環依賴 ([2b0bb96](https://github.com/cowcfj/save-to-notion/commit/2b0bb9602390814a223fad1bea0a9b1f5bacf147))

### 🧪 測試

- **toolbar:** 增加在匹配 highlights key 時觸發更新按鈕可見性的測試 ([2b0bb96](https://github.com/cowcfj/save-to-notion/commit/2b0bb9602390814a223fad1bea0a9b1f5bacf147))
- 增加單元測試以驗證新功能 ([2b0bb96](https://github.com/cowcfj/save-to-notion/commit/2b0bb9602390814a223fad1bea0a9b1f5bacf147))
- 增加對 sendMessage 回傳失敗的清除邏輯測試 ([2b0bb96](https://github.com/cowcfj/save-to-notion/commit/2b0bb9602390814a223fad1bea0a9b1f5bacf147))

### 🧹 其他變更

- add .gitattributes for line endings and language stats ([2a69f64](https://github.com/cowcfj/save-to-notion/commit/2a69f6486d920d4573635e3b68a815a887400cab))
- **deps-dev:** bump @babel/preset-env from 7.28.5 to 7.29.0 in the babel group ([#293](https://github.com/cowcfj/save-to-notion/issues/293)) ([a695e6a](https://github.com/cowcfj/save-to-notion/commit/a695e6a2a61b79ee36e8558abed443fc7c57a3d4))
- **deps-dev:** bump @babel/preset-env in the babel group ([a695e6a](https://github.com/cowcfj/save-to-notion/commit/a695e6a2a61b79ee36e8558abed443fc7c57a3d4))
- **deps-dev:** bump basic-ftp ([9f983f3](https://github.com/cowcfj/save-to-notion/commit/9f983f3c66173e14ae85293ff263d1d345c13023))
- **deps-dev:** bump basic-ftp from 5.0.5 to 5.2.0 in the npm_and_yarn group across 1 directory ([#287](https://github.com/cowcfj/save-to-notion/issues/287)) ([9f983f3](https://github.com/cowcfj/save-to-notion/commit/9f983f3c66173e14ae85293ff263d1d345c13023))
- **deps-dev:** bump rollup ([9c1b584](https://github.com/cowcfj/save-to-notion/commit/9c1b584a106da6bcedaf6613a58161edf1973349))
- **deps-dev:** bump rollup from 4.55.1 to 4.59.0 in the npm_and_yarn group across 1 directory ([#289](https://github.com/cowcfj/save-to-notion/issues/289)) ([9c1b584](https://github.com/cowcfj/save-to-notion/commit/9c1b584a106da6bcedaf6613a58161edf1973349))
- **deps-dev:** bump the linters group with 8 updates ([#292](https://github.com/cowcfj/save-to-notion/issues/292)) ([d7a63c7](https://github.com/cowcfj/save-to-notion/commit/d7a63c7779da1701f3846aaf2ef87ee6a2dce0b6))

## [2.36.3](https://github.com/cowcfj/save-to-notion/compare/v2.36.2...v2.36.3) (2026-02-25)

### 🐛 Bug 修復

- 修正 restoreLocalHighlight 方法以使用 restoreRangeWithRetry ([#284](https://github.com/cowcfj/save-to-notion/issues/284)) ([9ae3619](https://github.com/cowcfj/save-to-notion/commit/9ae36190540c5db34603501930eb2d2e8b46ab57))

### 🧹 其他變更

- clean up deprecated tests and update coverage config ([3cca664](https://github.com/cowcfj/save-to-notion/commit/3cca66471883f30faa1091c8654a9edbabcdbe35))
- 更新 Jest 配置與移除不必要的測試檔案 ([2f89a9b](https://github.com/cowcfj/save-to-notion/commit/2f89a9be8468ccda0383c06796a5bbea954c3747))

## [2.36.2](https://github.com/cowcfj/save-to-notion/compare/v2.36.1...v2.36.2) (2026-02-25)

### 🐛 Bug 修復

- **security:** 審核修復 — 移除不必要的 DOMParser 並添加 workflow 權限限制 ([#281](https://github.com/cowcfj/save-to-notion/issues/281)) ([6feaa90](https://github.com/cowcfj/save-to-notion/commit/6feaa9057383cf250956b578946a5b62afb2f0fb))
- 更新模組引入路徑以提高穩定性 ([#279](https://github.com/cowcfj/save-to-notion/issues/279)) ([d9a3f28](https://github.com/cowcfj/save-to-notion/commit/d9a3f28a548626a0f12465bd9e7373a59ae5090b))

## [2.36.1](https://github.com/cowcfj/save-to-notion/compare/v2.36.0...v2.36.1) (2026-02-24)

### 🐛 Bug 修復

- 修復 Chrome 商店安裝失敗的問題並優化打包體積 ([#277](https://github.com/cowcfj/save-to-notion/issues/277)) ([e8e61e3](https://github.com/cowcfj/save-to-notion/commit/e8e61e3cbe52df47372dd12a34312824c80d3195))

## [2.36.0](https://github.com/cowcfj/save-to-notion/compare/v2.35.0...v2.36.0) (2026-02-24)

### ✨ 新功能

- **logger:** 增強錯誤處理的上下文提取功能 ([086dee0](https://github.com/cowcfj/save-to-notion/commit/086dee03e8150b77c4a61fb8d7df4042ab3bcd98))
- 優化代碼註解與存儲邏輯 ([#273](https://github.com/cowcfj/save-to-notion/issues/273)) ([4cb47cb](https://github.com/cowcfj/save-to-notion/commit/4cb47cbc80ac0e10ca4d7189e124c1463ae8195f))
- 統一 UI 語言為繁體中文 ([#276](https://github.com/cowcfj/save-to-notion/issues/276)) ([0677430](https://github.com/cowcfj/save-to-notion/commit/067743096b18da55544258469e7a39f082413a2e))

### ♻️ 代碼重構

- 重構 StorageUtil 測試中的舊版 Storage 資料解析邏輯 ([4cb47cb](https://github.com/cowcfj/save-to-notion/commit/4cb47cbc80ac0e10ca4d7189e124c1463ae8195f))

## [2.35.0](https://github.com/cowcfj/save-to-notion/compare/v2.34.0...v2.35.0) (2026-02-22)

### ✨ 新功能

- implement native Chrome Side Panel for highlights ([#268](https://github.com/cowcfj/save-to-notion/issues/268)) ([eeff62f](https://github.com/cowcfj/save-to-notion/commit/eeff62f1ccbf47fd53a3be5e5e5aeec289b9b8cb))
- **sidepanel:** add Pending Sync view and improve sidepanel structure ([#271](https://github.com/cowcfj/save-to-notion/issues/271)) ([989e666](https://github.com/cowcfj/save-to-notion/commit/989e666d3554f1edead575e0b7694bf6239e11c6))

### 🐛 Bug 修復

- **popup:** remove orphaned 'Open in Notion' HTML fragment ([2bacb86](https://github.com/cowcfj/save-to-notion/commit/2bacb86c542b1caac7886b98246f3ba5af479014))
- **sidepanel:** 修正未同步頁面過濾邏輯 ([989e666](https://github.com/cowcfj/save-to-notion/commit/989e666d3554f1edead575e0b7694bf6239e11c6))

### ♻️ 代碼重構

- Remove legacy Toolbar UI components ([#270](https://github.com/cowcfj/save-to-notion/issues/270)) ([2bacb86](https://github.com/cowcfj/save-to-notion/commit/2bacb86c542b1caac7886b98246f3ba5af479014))
- **sidepanel:** 調整側邊欄文字顏色 ([989e666](https://github.com/cowcfj/save-to-notion/commit/989e666d3554f1edead575e0b7694bf6239e11c6))

### 🧪 測試

- 新增側邊欄測試 ([989e666](https://github.com/cowcfj/save-to-notion/commit/989e666d3554f1edead575e0b7694bf6239e11c6))

## [2.34.0](https://github.com/cowcfj/save-to-notion/compare/v2.33.0...v2.34.0) (2026-02-20)

### ✨ 新功能

- 增強內容錨定功能，改善模糊匹配 ([#263](https://github.com/cowcfj/save-to-notion/issues/263)) ([df579ae](https://github.com/cowcfj/save-to-notion/commit/df579ae518451b2b32209a16e77375347e7977ee))

### 🐛 Bug 修復

- 處理舊版數據遷移與穩定 URL 的儲存隔離衝突 (已修正分支) ([#267](https://github.com/cowcfj/save-to-notion/issues/267)) ([6877608](https://github.com/cowcfj/save-to-notion/commit/6877608f14b9cbd3251130f1a0c6f336042ec6d6))

## [2.33.0](https://github.com/cowcfj/save-to-notion/compare/v2.32.0...v2.33.0) (2026-02-19)

### ✨ 新功能

- 新增使用超能力的技能說明文件 ([4a2c415](https://github.com/cowcfj/save-to-notion/commit/4a2c41527f5ea51fd97096b08d9e6385aeb92c1c))
- 更新 Notion 服務以改善頁面內容提取和注入邏輯 ([#261](https://github.com/cowcfj/save-to-notion/issues/261)) ([3854e9e](https://github.com/cowcfj/save-to-notion/commit/3854e9eea012108b28aad72bc2768ef17e670635))

### 🧹 其他變更

- remove SKILL.md and stop tracking ([40b8fa0](https://github.com/cowcfj/save-to-notion/commit/40b8fa07970a8ffaa927db6a147a1a1e8952a0f0))

## [2.32.0](https://github.com/cowcfj/save-to-notion/compare/v2.31.1...v2.32.0) (2026-02-14)

### ✨ 新功能

- 增強 MetadataExtractor 和 NextJsExtractor 的標題一致性檢查 ([#258](https://github.com/cowcfj/save-to-notion/issues/258)) ([cf216c3](https://github.com/cowcfj/save-to-notion/commit/cf216c390ffa8f0225e5d3856335037776d2bb59))
- 實現穩定 URL 提取階段 1 ([#259](https://github.com/cowcfj/save-to-notion/issues/259)) ([5eef5af](https://github.com/cowcfj/save-to-notion/commit/5eef5af27e66a22270b10c3e50e165df986e702d))
- 實現穩定 URL 提取階段 2 ([#260](https://github.com/cowcfj/save-to-notion/issues/260)) ([7a1748a](https://github.com/cowcfj/save-to-notion/commit/7a1748a63185f3e8644e69697b2a4ba3fb0144f6))
- 新增介面縮放設定 ([#256](https://github.com/cowcfj/save-to-notion/issues/256)) ([24d25ab](https://github.com/cowcfj/save-to-notion/commit/24d25ab1af052577c002273fea46f484f4d37f29))
- 更新 config.yaml 以新增忽略模式，刪除測試輸出檔案 ([cc9d300](https://github.com/cowcfj/save-to-notion/commit/cc9d3009314c7b7322654416681503a72fecef3d))
- 更新配置文件以增強忽略模式，包含更多文件類型 ([4aab5d4](https://github.com/cowcfj/save-to-notion/commit/4aab5d4b62ac1332a8841cd7b76a9725f6b720e9))

### 🐛 Bug 修復

- **imageUtils:** 修正 cleanImageUrl 函數的邊界條件測試 ([24d25ab](https://github.com/cowcfj/save-to-notion/commit/24d25ab1af052577c002273fea46f484f4d37f29))

### 🧪 測試

- **retryManager:** 增強重試管理器的錯誤日誌測試 ([24d25ab](https://github.com/cowcfj/save-to-notion/commit/24d25ab1af052577c002273fea46f484f4d37f29))

## [2.31.1](https://github.com/cowcfj/save-to-notion/compare/v2.31.0...v2.31.1) (2026-02-10)

### 🧹 其他變更

- 移除 package-extension.sh 中的 lib 目錄複製步驟 ([56de324](https://github.com/cowcfj/save-to-notion/commit/56de324af1fa9dc05e5e9ea7f1576dbd58c9b8bc))

## [2.31.0](https://github.com/cowcfj/save-to-notion/compare/v2.30.0...v2.31.0) (2026-02-10)

### ✨ 新功能

- 更新依賴與優化內容提取邏輯 ([#252](https://github.com/cowcfj/save-to-notion/issues/252)) ([acbf5c5](https://github.com/cowcfj/save-to-notion/commit/acbf5c5813e44f881466af6ef69e20711e5e4125))

### 📝 文檔更新

- 更新 README.md ([c13267b](https://github.com/cowcfj/save-to-notion/commit/c13267bbb9939e22a29d00d2d2a2d8f63c119c54))

### 🧹 其他變更

- 移除 lib 目錄及其相關說明文件 ([1060932](https://github.com/cowcfj/save-to-notion/commit/10609320cd98ccec53d0985f2dfc747e455c5c56))

## [2.30.0](https://github.com/cowcfj/save-to-notion/compare/v2.29.0...v2.30.0) (2026-02-08)

### ✨ 新功能

- 新增 Next.js 提取器以支持內容提取 ([#250](https://github.com/cowcfj/save-to-notion/issues/250)) ([c8fa9a3](https://github.com/cowcfj/save-to-notion/commit/c8fa9a3f9004c44538e7389f920461323ddb4ed1))

### 🐛 Bug 修復

- 修正 Chrome 使用者徽章標籤格式並更新擴展描述 ([b567fc0](https://github.com/cowcfj/save-to-notion/commit/b567fc0b1e842b3c492ea7eb4c25b6a23c3340e1))

## [2.29.0](https://github.com/cowcfj/save-to-notion/compare/v2.28.0...v2.29.0) (2026-02-08)

### ✨ 新功能

- 更新資料來源選擇器及日誌記錄功能 ([#247](https://github.com/cowcfj/save-to-notion/issues/247)) ([060f182](https://github.com/cowcfj/save-to-notion/commit/060f18271472f5f635afbcf5bef0e38b42c43889))

### 🐛 Bug 修復

- **constants:** 更新 Notion API 版本註解 ([060f182](https://github.com/cowcfj/save-to-notion/commit/060f18271472f5f635afbcf5bef0e38b42c43889))
- **SearchableDatabaseSelector:** 調整資料來源計數邏輯 ([060f182](https://github.com/cowcfj/save-to-notion/commit/060f18271472f5f635afbcf5bef0e38b42c43889))
- 修正 sanitizeApiError 函數的測試用例 ([060f182](https://github.com/cowcfj/save-to-notion/commit/060f18271472f5f635afbcf5bef0e38b42c43889))

### ♻️ 代碼重構

- **InjectionService:** 確保測試用例的清理 ([060f182](https://github.com/cowcfj/save-to-notion/commit/060f18271472f5f635afbcf5bef0e38b42c43889))
- 更新 StorageManager 和 Logger 測試以包含新的 Logger 方法 ([060f182](https://github.com/cowcfj/save-to-notion/commit/060f18271472f5f635afbcf5bef0e38b42c43889))

### 🧪 測試

- **tests:** 增加單元測試以驗證日誌層級和資料來源計數 ([060f182](https://github.com/cowcfj/save-to-notion/commit/060f18271472f5f635afbcf5bef0e38b42c43889))
- 增加 highlightHandlers, logHandlers, notionHandlers 和 saveHandlers 的測試 ([060f182](https://github.com/cowcfj/save-to-notion/commit/060f18271472f5f635afbcf5bef0e38b42c43889))

## [2.28.0](https://github.com/cowcfj/save-to-notion/compare/v2.27.0...v2.28.0) (2026-02-04)

### ✨ 新功能

- implement debug log export MVP ([#245](https://github.com/cowcfj/save-to-notion/issues/245)) ([becb08b](https://github.com/cowcfj/save-to-notion/commit/becb08b44662df60083cd81e8f042203389a178c))
- 更新 .gitignore 以包含新的文檔和報告文件 ([a1ec677](https://github.com/cowcfj/save-to-notion/commit/a1ec677c52f12c9c81519e012f21abfd59556389))
- 更新日誌記錄以提高可讀性和可追蹤性 ([#244](https://github.com/cowcfj/save-to-notion/issues/244)) ([b29be37](https://github.com/cowcfj/save-to-notion/commit/b29be37c5f3d55be77c2e660bc3392441d99ab8a))
- 更新選項頁面按鈕以包含圖示並改善導出按鈕行為 ([#246](https://github.com/cowcfj/save-to-notion/issues/246)) ([5a2fb0e](https://github.com/cowcfj/save-to-notion/commit/5a2fb0ee7b209e2ab536a8bac134059301382d35))

### 🐛 Bug 修復

- 改善受限頁面保存時的錯誤訊息 ([#242](https://github.com/cowcfj/save-to-notion/issues/242)) ([c672619](https://github.com/cowcfj/save-to-notion/commit/c672619c95adfb873fd8d97a5a2706bd00d4af79))

## [2.27.0](https://github.com/cowcfj/save-to-notion/compare/v2.26.0...v2.27.0) (2026-02-01)

### ✨ 新功能

- 優化錯誤處理和訊息格式化 ([#240](https://github.com/cowcfj/save-to-notion/issues/240)) ([98ec23b](https://github.com/cowcfj/save-to-notion/commit/98ec23b930f34f5fb375466c38274038c0610dfe))

## [2.26.0](https://github.com/cowcfj/save-to-notion/compare/v2.25.0...v2.26.0) (2026-02-01)

### ✨ 新功能

- 優化錯誤處理及訊息格式化 ([#239](https://github.com/cowcfj/save-to-notion/issues/239)) ([0359721](https://github.com/cowcfj/save-to-notion/commit/0359721923c72d73eec16636046a97bb75a5da33))
- 新增 `baseline-browser-mapping` 依賴並更新背景腳本與設定以支援瀏覽器映射功能。 ([e46da8a](https://github.com/cowcfj/save-to-notion/commit/e46da8abf16f74d4a992ad0880dbaa0d195a744d))

### 🐛 Bug 修復

- **background:** 改進錯誤處理 ([0359721](https://github.com/cowcfj/save-to-notion/commit/0359721923c72d73eec16636046a97bb75a5da33))

### ♻️ 代碼重構

- **tests:** 調整測試導入路徑 ([0359721](https://github.com/cowcfj/save-to-notion/commit/0359721923c72d73eec16636046a97bb75a5da33))

### 🧪 測試

- 增加 e2e 測試覆蓋率及修復測試問題 ([#233](https://github.com/cowcfj/save-to-notion/issues/233)) ([906fa07](https://github.com/cowcfj/save-to-notion/commit/906fa07302aed3a3e7050b4fb58528e617129f18))

### 🧹 其他變更

- **deps-dev:** bump @babel/core from 7.28.5 to 7.29.0 ([#235](https://github.com/cowcfj/save-to-notion/issues/235)) ([b92d517](https://github.com/cowcfj/save-to-notion/commit/b92d517032979145196511a4fed6264fb7a30e07))
- **deps-dev:** bump @playwright/test from 1.57.0 to 1.58.1 ([#237](https://github.com/cowcfj/save-to-notion/issues/237)) ([008a91d](https://github.com/cowcfj/save-to-notion/commit/008a91dc7d88449088036779aada0641dbb26955))
- **deps:** bump @notionhq/client from 5.6.0 to 5.9.0 ([#236](https://github.com/cowcfj/save-to-notion/issues/236)) ([febb411](https://github.com/cowcfj/save-to-notion/commit/febb41127c452d6f61d00dc48d3fafd3da89df89))
- 更新 .gitignore 檔案以調整忽略規則 ([b7c7557](https://github.com/cowcfj/save-to-notion/commit/b7c755739cd669deda85bf6f320e7b1ec5d69089))

## [2.25.0](https://github.com/cowcfj/save-to-notion/compare/v2.24.0...v2.25.0) (2026-01-16)

### ✨ 新功能

- 增加資料庫搜尋功能及排序邏輯 ([#230](https://github.com/cowcfj/save-to-notion/issues/230)) ([b8c5e4a](https://github.com/cowcfj/save-to-notion/commit/b8c5e4aa9dbb0c42c6955ce26fedfb4dca238b1b))

## [2.24.0](https://github.com/cowcfj/save-to-notion/compare/v2.23.0...v2.24.0) (2026-01-16)

### ✨ 新功能

- 改善用戶界面與可用性 ([#229](https://github.com/cowcfj/save-to-notion/issues/229)) ([811059d](https://github.com/cowcfj/save-to-notion/commit/811059d83b8979127c366558580d50109aae50d1))

### 🐛 Bug 修復

- upgrade @notionhq/client from 5.4.0 to 5.6.0 ([#228](https://github.com/cowcfj/save-to-notion/issues/228)) ([ccc321f](https://github.com/cowcfj/save-to-notion/commit/ccc321f687eecd8872a44b957d469c14602665e4))

### 📝 文檔更新

- 更新 README.md 專案說明。 ([aa3df49](https://github.com/cowcfj/save-to-notion/commit/aa3df49e2a91b5d189829444c202c77d6617ce67))

### ♻️ 代碼重構

- 更新技術架構與核心技術說明 ([a950085](https://github.com/cowcfj/save-to-notion/commit/a9500853612127d0c0e1fd26125db9600af72a01))
- 重構錯誤處理及移除不必要的代碼 ([#222](https://github.com/cowcfj/save-to-notion/issues/222)) ([db20a0b](https://github.com/cowcfj/save-to-notion/commit/db20a0b7ec672e0a7b8834ae7408c08fdacc6876))

### 🧹 其他變更

- **deps-dev:** bump jsdom from 26.1.0 to 27.4.0 ([#225](https://github.com/cowcfj/save-to-notion/issues/225)) ([5d2f6a6](https://github.com/cowcfj/save-to-notion/commit/5d2f6a6f93600b40d7ec786df50f79538c974eaf))
- **deps-dev:** bump rollup from 4.53.3 to 4.54.0 ([#226](https://github.com/cowcfj/save-to-notion/issues/226)) ([9a87706](https://github.com/cowcfj/save-to-notion/commit/9a877066e3f1e7b7d2fc46d9206e0d23118730a8))
- 更新 .gitignore 以排除新的代理技能文檔 ([a163937](https://github.com/cowcfj/save-to-notion/commit/a1639374f26a35d85da8f4a36b742ef6a94b3def))

## [2.23.0](https://github.com/cowcfj/save-to-notion/compare/v2.22.0...v2.23.0) (2025-12-30)

### ✨ 新功能

- 新增標註持久化和樣式管理功能 ([#220](https://github.com/cowcfj/save-to-notion/issues/220)) ([a8ab942](https://github.com/cowcfj/save-to-notion/commit/a8ab942aa778ab0f4c34e2cc8b29f29b45054ee0))

### 📝 文檔更新

- 更新 README.md 說明文件。 ([f292a2d](https://github.com/cowcfj/save-to-notion/commit/f292a2d856a1fb267a99f37abfe8a35cbe94538b))

### ♻️ 代碼重構

- **HighlightStorage.test:** 增加 collectForNotion 方法的邊界檢查與高亮映射測試 ([a8ab942](https://github.com/cowcfj/save-to-notion/commit/a8ab942aa778ab0f4c34e2cc8b29f29b45054ee0))

## [2.22.0](https://github.com/cowcfj/save-to-notion/compare/v2.21.0...v2.22.0) (2025-12-26)

### ✨ 新功能

- 優化 TabService 和 Promise 使用邏輯 ([#210](https://github.com/cowcfj/save-to-notion/issues/210)) ([c59df77](https://github.com/cowcfj/save-to-notion/commit/c59df7771abb798bd6caaeee13888aec12ebdf53))
- 增加標註樣式選擇功能及清理代碼 ([#217](https://github.com/cowcfj/save-to-notion/issues/217)) ([d1fa92e](https://github.com/cowcfj/save-to-notion/commit/d1fa92efcb96ce02f711ac448bafa92bdb8deadf))
- 改進性能優化器和自適應性能管理器 ([#216](https://github.com/cowcfj/save-to-notion/issues/216)) ([2f83a2d](https://github.com/cowcfj/save-to-notion/commit/2f83a2d77405cdda16373f49acfaaa19dcec2d66))
- 新增 .agent/rules/ 到 .gitignore ([5831e48](https://github.com/cowcfj/save-to-notion/commit/5831e4827ba1f258ab4752c79423592b7e2571ba))
- 更新 README 和 index.html，新增圖片展示及輕盒子功能 ([8df8a16](https://github.com/cowcfj/save-to-notion/commit/8df8a16f07e3afefe47c3119f430e80ebb096241))

### 🐛 Bug 修復

- 確保在已銷毀狀態下，方法能正常處理並返回預期結果 ([2f83a2d](https://github.com/cowcfj/save-to-notion/commit/2f83a2d77405cdda16373f49acfaaa19dcec2d66))

### ♻️ 代碼重構

- format code with Prettier ([#213](https://github.com/cowcfj/save-to-notion/issues/213)) ([e676619](https://github.com/cowcfj/save-to-notion/commit/e676619e1a41e8c71c9fb7b2b640b0ac6c01b7c3))

### 🧹 其他變更

- 移除設定頁面使用者介面。 ([dd667c9](https://github.com/cowcfj/save-to-notion/commit/dd667c98e7a3f869a9603ed328c60966f533ca28))

## [2.21.0](https://github.com/cowcfj/save-to-notion/compare/v2.20.0...v2.21.0) (2025-12-24)

### ✨ 新功能

- 增加 Notion API 操作特定配置及驗證功能 ([#207](https://github.com/cowcfj/save-to-notion/issues/207)) ([f7e833f](https://github.com/cowcfj/save-to-notion/commit/f7e833f29de2ab31880fbbc2ae6e099e52350f8a))
- 新增頁面驗證與強制刷新功能 ([#209](https://github.com/cowcfj/save-to-notion/issues/209)) ([f02edc6](https://github.com/cowcfj/save-to-notion/commit/f02edc651e0f591f0f9cd311b856a520a6c6a602))
- 重構 NotionService 圖片過濾邏輯及更新 API 路徑 ([#208](https://github.com/cowcfj/save-to-notion/issues/208)) ([0da3d5c](https://github.com/cowcfj/save-to-notion/commit/0da3d5c7458926405ac2efdcce5c944628b5a85a))
- 重構異步操作並改進日誌記錄 ([#204](https://github.com/cowcfj/save-to-notion/issues/204)) ([d7b82f2](https://github.com/cowcfj/save-to-notion/commit/d7b82f21a30f168896147c8736cb31189cb348e2))
- 重構目錄結構，模塊化背景服務與內容提取系統 ([b2e8224](https://github.com/cowcfj/save-to-notion/commit/b2e8224e60e27cf7c015572bfdbd60ec12e0975c))
- 重構背景服務與測試改善 ([#206](https://github.com/cowcfj/save-to-notion/issues/206)) ([4e98f3f](https://github.com/cowcfj/save-to-notion/commit/4e98f3fb36d7875c2bc6e4b6100a71280fa0c156))

## [2.20.0](https://github.com/cowcfj/save-to-notion/compare/v2.19.2...v2.20.0) (2025-12-22)

### ✨ 新功能

- Add Chrome Web Store and DeepSource badges to README.md ([#199](https://github.com/cowcfj/save-to-notion/issues/199)) ([1a82e58](https://github.com/cowcfj/save-to-notion/commit/1a82e58deba63537622c21aa57ec6d707f7d00f7))
- 增強 validatePrivilegedRequest 函數的安全性檢查邏輯 ([#203](https://github.com/cowcfj/save-to-notion/issues/203)) ([6264e3a](https://github.com/cowcfj/save-to-notion/commit/6264e3a10bfae8ac9063234fcee8ca097f437b4f))
- 新增遷移工具 UI 元素與應用程式版本號顯示功能 ([#201](https://github.com/cowcfj/save-to-notion/issues/201)) ([fc51a0b](https://github.com/cowcfj/save-to-notion/commit/fc51a0b667095db402204fef1f0c4dc3bc537a4c))
- 更新 release-please 配置，新增排除路徑與檔案 ([1e63418](https://github.com/cowcfj/save-to-notion/commit/1e6341826d611ecb2355bdb62229bb0809834230))
- 更新靜態網站部署工作流程及新增隱私政策頁面 ([c3442de](https://github.com/cowcfj/save-to-notion/commit/c3442dea575d8e3c44145a1b8408cffe6c4ba017))
- 重構遷移處理邏輯至單獨模組 ([#202](https://github.com/cowcfj/save-to-notion/issues/202)) ([bfcdfaa](https://github.com/cowcfj/save-to-notion/commit/bfcdfaa40ea1f34dbd9e236d1340dd803a8b37b0))

### 🧹 其他變更

- 更新網站首頁內容並同步專案說明文件 ([01a3ed1](https://github.com/cowcfj/save-to-notion/commit/01a3ed1efd7d7d885f6fa3302b2d65f81ce2653e))

## [2.19.2](https://github.com/cowcfj/save-to-notion/compare/v2.19.1...v2.19.2) (2025-12-21)

### 🐛 Bug 修復

- 增加選項目錄的複製功能至打包腳本 ([#196](https://github.com/cowcfj/save-to-notion/issues/196)) ([23d727b](https://github.com/cowcfj/save-to-notion/commit/23d727b2f7516e116566ca0a25d71ec0d36be2d2))

### 📝 文檔更新

- 更新 README.md 說明文件。 ([6377f05](https://github.com/cowcfj/save-to-notion/commit/6377f05d9ec03b1ebca9ff0dd793849ef3b57b1a))
- 更新專案文件 ([255f234](https://github.com/cowcfj/save-to-notion/commit/255f2344a895fd80c575e1e0f9985536d97dd571))

### ♻️ 代碼重構

- format code with Prettier ([#194](https://github.com/cowcfj/save-to-notion/issues/194)) ([3979a1c](https://github.com/cowcfj/save-to-notion/commit/3979a1c9462faa84894d44757165aaf735bb5b38))

### 🧹 其他變更

- 更新 README 檔案並調整首頁內容。 ([ba244dd](https://github.com/cowcfj/save-to-notion/commit/ba244ddd3b71325184aacba960234af738a70172))

## [2.19.1](https://github.com/cowcfj/save-to-notion/compare/v2.19.0...v2.19.1) (2025-12-21)

### 🐛 Bug 修復

- 移除打包過程中的 help.html 檔案複製 ([ab3c5ed](https://github.com/cowcfj/save-to-notion/commit/ab3c5ed37c57d4cae7167d4d60c28fac4425e52d))

## [2.19.0](https://github.com/cowcfj/save-to-notion/compare/v2.18.1...v2.19.0) (2025-12-21)

### ✨ 新功能

- **migration:** 完成標註數據遷移工具的重構與測試 ([#187](https://github.com/cowcfj/save-to-notion/issues/187)) ([cbd05f0](https://github.com/cowcfj/save-to-notion/commit/cbd05f072402b579a195bcc75526627be7651636))
- **tests:** 增加背景狀態更新測試及內容腳本整合測試的模擬 ([6fd0172](https://github.com/cowcfj/save-to-notion/commit/6fd0172a44be1239ee0b31dedccc00f3e9ddc718))
- **tests:** 更新背景狀態測試和內容腳本整合測試的模擬 ([bc748a4](https://github.com/cowcfj/save-to-notion/commit/bc748a4cdc8735002f0d97e08aac3e46c4aa26d3))
- 新增 Preloader 功能及高亮標註自動恢復 ([#191](https://github.com/cowcfj/save-to-notion/issues/191)) ([dc8d261](https://github.com/cowcfj/save-to-notion/commit/dc8d261c44900b0b27f5ace5a1d318d349d62eda))
- 新增功能以改善用戶體驗 ([0cf6d74](https://github.com/cowcfj/save-to-notion/commit/0cf6d74b7cdd60c780c7329f6aa048a5a60fc668))
- 新增存儲和用戶界面管理功能 ([#189](https://github.com/cowcfj/save-to-notion/issues/189)) ([f56f6a9](https://github.com/cowcfj/save-to-notion/commit/f56f6a9151ded0ed1a7343aa00914b73296566f0))
- 更新 Codecov 配置以允許攜帶上次覆蓋率並新增快速測試命令 ([0778b03](https://github.com/cowcfj/save-to-notion/commit/0778b03c496e00d6f01f7c2b64e98fe77b85e688))
- 更新選項頁面 UI 與功能 ([#190](https://github.com/cowcfj/save-to-notion/issues/190)) ([d449a53](https://github.com/cowcfj/save-to-notion/commit/d449a5363443a75490cf298739baa4010bb33633))

### 🐛 Bug 修復

- 禁用 carryforward 以防止保留先前的覆蓋率數據 ([64b8e08](https://github.com/cowcfj/save-to-notion/commit/64b8e0842b0e7144ec51700727827657a88a9b67))

### ♻️ 代碼重構

- format code with Prettier ([#192](https://github.com/cowcfj/save-to-notion/issues/192)) ([4871a49](https://github.com/cowcfj/save-to-notion/commit/4871a4996bba0b33a6cba9b61d9330ad0f6e8a5e))
- **MigrationExecutor:** 移除不必要的註解 ([cbd05f0](https://github.com/cowcfj/save-to-notion/commit/cbd05f072402b579a195bcc75526627be7651636))
- **tests:** 更新 DataSourceManager 測試中的 json 方法，改用 Promise.resolve 以符合預期行為 ([f56f6a9](https://github.com/cowcfj/save-to-notion/commit/f56f6a9151ded0ed1a7343aa00914b73296566f0))
- 更新 codecov.yml，排除已重構的遷移檔案以避免計算覆蓋率 ([2175ae1](https://github.com/cowcfj/save-to-notion/commit/2175ae16a07e38d89017a89a7e2c12f2fbcc9fe0))
- 移除 HighlightManager 初始化中的無痛自動遷移步驟 ([24c9e03](https://github.com/cowcfj/save-to-notion/commit/24c9e03fa1edbea3bbc5391aa367fc85672b75a5))

### 👷 建置與 CI

- 優化 Rollup 配置 ([f56f6a9](https://github.com/cowcfj/save-to-notion/commit/f56f6a9151ded0ed1a7343aa00914b73296566f0))

### 🧹 其他變更

- 刪除 `utils.test.js` 單元測試檔案並修改 `codecov.yml` 配置。 ([03ddb59](https://github.com/cowcfj/save-to-notion/commit/03ddb5984ae291c085afc35e12364fd40693bfd4))
- 忽略程式碼覆蓋率報告檔案並新增至 .gitignore。 ([176be72](https://github.com/cowcfj/save-to-notion/commit/176be7265fcdc518ba25d8260376e2d2c77aff04))
- 更新 .gitignore 檔案以反映新的忽略規則。 ([88bb16d](https://github.com/cowcfj/save-to-notion/commit/88bb16d7aba162fd4b3bb86c43ac68ef26acf778))
- 更新 Codecov 配置 ([99a10a3](https://github.com/cowcfj/save-to-notion/commit/99a10a3cc97489a9c0c4d35fd801dabc0c102edb))
- 更新 lcov 覆蓋率數據。 ([b679d77](https://github.com/cowcfj/save-to-notion/commit/b679d772382d31ee67f9d4450a40e4f669c10047))
- 移除 MCP 交互式測試指南文件 ([887557a](https://github.com/cowcfj/save-to-notion/commit/887557a2c2d19893e8066642c240e4fce3151aac))
- 移除 Thomas Frank 方案的整合測試與對比測試文件 ([443cd19](https://github.com/cowcfj/save-to-notion/commit/443cd193fc384312fd5d8cd6a9764c80ba11e83d))
- 移除過時的 MIGRATION-STATUS.md 文件 ([059a2cb](https://github.com/cowcfj/save-to-notion/commit/059a2cbd52b1c4ee9ba20ca6fff005154bdb5689))

## [2.18.1](https://github.com/cowcfj/save-to-notion/compare/v2.18.0...v2.18.1) (2025-12-20)

### 🐛 Bug 修復

- 修正 e2e 測試命令以使用非生產環境構建 ([#183](https://github.com/cowcfj/save-to-notion/issues/183)) ([d9cb27a](https://github.com/cowcfj/save-to-notion/commit/d9cb27a1eef6e763d38e6b74ea59d8004da8a810))

### 👷 建置與 CI

- 新增程式碼覆蓋率報告檔案。 ([600da1f](https://github.com/cowcfj/save-to-notion/commit/600da1fa6c735e538a1634666c0aa77c8dbe13b3))

### 🧹 其他變更

- 更新 README.md，合併 Highlighter 進入入口文件說明 ([6b17887](https://github.com/cowcfj/save-to-notion/commit/6b17887d2010d6d7c6cdafeb76ec308149a61fb9))
- 更新文檔站點識別模式與單元測試 ([#186](https://github.com/cowcfj/save-to-notion/issues/186)) ([7e33d43](https://github.com/cowcfj/save-to-notion/commit/7e33d43cf8b499b45fee09ba65aea55fb6e6618e))
- 更新程式碼覆蓋率報告資料。 ([831396b](https://github.com/cowcfj/save-to-notion/commit/831396b942dfb6f42d9ea5bcb76712e0ccab85f6))
- 移除 utils.js 的單元測試及相關文件 ([#185](https://github.com/cowcfj/save-to-notion/issues/185)) ([6a21571](https://github.com/cowcfj/save-to-notion/commit/6a21571a9111b01702d64590ed5c2983e8f3e596))

## [2.18.0](https://github.com/cowcfj/save-to-notion/compare/v2.17.0...v2.18.0) (2025-12-20)

### ✨ 新功能

- 增強 actionHandlers 測試覆蓋率，新增 savePage 流程測試 ([d834e2e](https://github.com/cowcfj/save-to-notion/commit/d834e2e1f4fd5ee96eb46c8463ad4351669b51e4))
- 擴充廣告元素選擇器以支持頁面複雜度檢測 ([#180](https://github.com/cowcfj/save-to-notion/issues/180)) ([f71d468](https://github.com/cowcfj/save-to-notion/commit/f71d468f7d8a83c7286800ba678e2121c103a462))

### ♻️ 代碼重構

- 刪除 ImageCollector 中重複的 Logger 記錄，提升代碼整潔度 ([23bb205](https://github.com/cowcfj/save-to-notion/commit/23bb2050f0685d9a939191853399a176b5c01510))
- 刪除 Range.testable.js ([aea052b](https://github.com/cowcfj/save-to-notion/commit/aea052bbca6d3d54b74179539e2e068a3210da3f))
- 刪除冗餘的 background-utils 測試檔 ([8d9a56a](https://github.com/cowcfj/save-to-notion/commit/8d9a56ab6e841b65f3b8fa4124228ab64824c2d1))
- 模組化 Logger、ImageUtils 和 StorageUtil ([#181](https://github.com/cowcfj/save-to-notion/issues/181)) ([23bb205](https://github.com/cowcfj/save-to-notion/commit/23bb2050f0685d9a939191853399a176b5c01510))

### 🧹 其他變更

- 刪除未使用的 utils-wrapper.js ([c2d84e8](https://github.com/cowcfj/save-to-notion/commit/c2d84e888c4703c51e9336c14ae5e346b59d4795))
- 在 actionHandlers 測試中添加 Chrome API 使用說明註解 ([#182](https://github.com/cowcfj/save-to-notion/issues/182)) ([eadfda0](https://github.com/cowcfj/save-to-notion/commit/eadfda0b5b49e6ae36f9e8c460f93cc7bd24c848))
- 更新程式碼覆蓋率報告。 ([052f6e9](https://github.com/cowcfj/save-to-notion/commit/052f6e98a0f4318ca9b0a6f83961d955f2f9b79c))
- 更新覆蓋率報告。 ([bd3103d](https://github.com/cowcfj/save-to-notion/commit/bd3103dfae7f74674038cc1a4f80bc968285ac78))
- 清理 jest.config.js 中已刪除的 testable 檔案引用 ([a97c54b](https://github.com/cowcfj/save-to-notion/commit/a97c54b0a15468d42fa6a5b0c771657e869b04c1))
- 移除 htmlToNotionConverter.js 的過時引用 ([7535347](https://github.com/cowcfj/save-to-notion/commit/7535347cd5ce81f5acaa371207cc108c036ad989))
- 移除不再使用的測試替身文件以修復覆蓋率計算 ([72c2bfa](https://github.com/cowcfj/save-to-notion/commit/72c2bfac363373bb054e18eb5b35618a91c9bafa))

## [2.17.0](https://github.com/cowcfj/save-to-notion/compare/v2.16.0...v2.17.0) (2025-12-17)

### ✨ 新功能

- 優化生產環境下的測試代碼剝離插件 ([7cd0246](https://github.com/cowcfj/save-to-notion/commit/7cd02465598f4876a37ad6edc278d9daacaeaebf))
- 全面改版說明頁面使用者介面與體驗，並更新使用者指南。 ([7b452eb](https://github.com/cowcfj/save-to-notion/commit/7b452eb2eb5e02ab2ec26195af6fb9c8e5c028a1))
- 增加 Jest 覆蓋率報告格式的 JSON 輸出 ([328fed9](https://github.com/cowcfj/save-to-notion/commit/328fed94db401624f183a498e52bcd8220498de7))
- 增強測試覆蓋率及新增用戶登錄功能 ([#174](https://github.com/cowcfj/save-to-notion/issues/174)) ([d6bc6dd](https://github.com/cowcfj/save-to-notion/commit/d6bc6dd695f6cba7acc63500a1d34bff264a428b))
- 新增多個工作流程與規則文件以改善開發體驗 ([0ab8cbd](https://github.com/cowcfj/save-to-notion/commit/0ab8cbdf130c16e0c39b6e41f0772ab75dc0f0cd))
- 新增拉取請求模板以標準化描述，改善代碼審查流程 ([a995d41](https://github.com/cowcfj/save-to-notion/commit/a995d416192213a5638db665e7e8fa8a4b2b5e9f))
- 新增測試編寫原則與策略文檔 ([00aed57](https://github.com/cowcfj/save-to-notion/commit/00aed57f8dd6778698b557d9e2e7ff6c300c2469))
- 新增用戶登錄功能 ([fbf1cb6](https://github.com/cowcfj/save-to-notion/commit/fbf1cb63a3d3c7d9c9ce08fac03d37f43d829300))
- 新增程式碼審核規則文件以提升代碼審查質量 ([36d9f8b](https://github.com/cowcfj/save-to-notion/commit/36d9f8bd939179a7a3b305b62fcef2f6306018a3))
- 新增調試規則文件以系統化錯誤排查流程 ([ced9647](https://github.com/cowcfj/save-to-notion/commit/ced96472b4b418d436ab112c47730e1b1acc27d9))
- 新增重構代理規則並優化審閱者、除錯及 ES6 代理的觸發條件與 glob 模式。 ([d4e23be](https://github.com/cowcfj/save-to-notion/commit/d4e23befff9b389105c70152178cdfa33cf67352))
- 模擬 tabs.get 返回已完成狀態以增強 onInstalled 測試覆蓋率 ([6db371f](https://github.com/cowcfj/save-to-notion/commit/6db371f63803c22ab6baa4fe16132aa5fa58b462))

### 🐛 Bug 修復

- 修正顯示更新通知的競態條件錯誤 ([#173](https://github.com/cowcfj/save-to-notion/issues/173)) ([6ac36b5](https://github.com/cowcfj/save-to-notion/commit/6ac36b5e6430d765cbf31b428650572a9afaf73d))

### 👷 建置與 CI

- 修復覆蓋率上傳問題，在 main 分支也收集並上傳覆蓋率數據 ([c38e9fb](https://github.com/cowcfj/save-to-notion/commit/c38e9fb0de1d4e8d3cf00357dcb47733c197092f))

### 🧹 其他變更

- 新增對 RELEASE_NOTES_v\*.md 的忽略規則 ([163add1](https://github.com/cowcfj/save-to-notion/commit/163add1a73b28f3642caa1a42d8557a149f553a5))
- 移除 CI 中的 Jest 測試並更新測試流程 ([#171](https://github.com/cowcfj/save-to-notion/issues/171)) ([9ac0c26](https://github.com/cowcfj/save-to-notion/commit/9ac0c26a675cb83882fbd5da12b2337f0cc9c6f0))
- 移除過時的版本發布說明文件 ([edffb74](https://github.com/cowcfj/save-to-notion/commit/edffb749bfb6c98e2c2d148c153a8c69947cc27e))

## [2.16.0](https://github.com/cowcfj/save-to-notion/compare/v2.15.0...v2.16.0) (2025-12-15)

### ✨ 新功能

- Enhance highlighter tool and optimize content extraction ([#168](https://github.com/cowcfj/save-to-notion/issues/168)) ([ae7412e](https://github.com/cowcfj/save-to-notion/commit/ae7412ec1b74cf806f0ed8f98d88479c5d0b1c34))
- 新增多個 byterover 規則文件到 .gitignore ([8807bf9](https://github.com/cowcfj/save-to-notion/commit/8807bf924e0951883af89a9620762e374aace8a3))

### 🐛 Bug 修復

- 統一測試退出行為及排除未實作測試 ([#166](https://github.com/cowcfj/save-to-notion/issues/166)) ([57cf8da](https://github.com/cowcfj/save-to-notion/commit/57cf8da7675937940f93087330fe5ea5f034ed45))
- 統一錯誤日誌記錄與回調參數名稱 ([#165](https://github.com/cowcfj/save-to-notion/issues/165)) ([2edab2e](https://github.com/cowcfj/save-to-notion/commit/2edab2ed304a6ed5700b67b5fe4bef35b59d7994))

### ♻️ 代碼重構

- 重構 normalizeUrl 函數以提高可讀性，更新日誌記錄信息 ([#167](https://github.com/cowcfj/save-to-notion/issues/167)) ([ccf7b83](https://github.com/cowcfj/save-to-notion/commit/ccf7b83dd6fb6cb37808ea701c57d859216dbd6a))

### 🧪 測試

- improve test coverage for Logger, HighlightManager and content scripts ([acd46e2](https://github.com/cowcfj/save-to-notion/commit/acd46e272727ef6a707d37571081f83e12560246)), closes [#169](https://github.com/cowcfj/save-to-notion/issues/169)

### 🧹 其他變更

- 更新 .gitignore 忽略模式 ([1d7e15f](https://github.com/cowcfj/save-to-notion/commit/1d7e15f1ef7426587790d396fcba865b05d118e0))

## [2.15.0](https://github.com/cowcfj/save-to-notion/compare/v2.14.4...v2.15.0) (2025-12-09)

### ✨ 新功能

- 支援手動觸發發布工作流程並調整資產打包與上傳的標籤處理邏輯。 ([58bf0af](https://github.com/cowcfj/save-to-notion/commit/58bf0af3b99326c59a0b83f2edee836b57773ffd))

### 🐛 Bug 修復

- force add package script ignored by gitignore ([54adefd](https://github.com/cowcfj/save-to-notion/commit/54adefd3952a7660435872d74551f94121019c29))

## [2.14.4](https://github.com/cowcfj/save-to-notion/compare/v2.14.3...v2.14.4) (2025-12-09)

### ✨ 新功能

- 新增 CodeRabbit 自動程式碼審查設定並簡化 DeepSource 配置。 ([b7c34c1](https://github.com/cowcfj/save-to-notion/commit/b7c34c15c5cd028bf2505344dbdc5ef8dd0da65e))
- 新增 release-please 工作流程與配置，整合自動化版本釋出與資產上傳 ([848c540](https://github.com/cowcfj/save-to-notion/commit/848c540888501ff8082f512664544d3858cdcd04))
- 重構 CI 工作流程，新增測試與構建步驟，移除舊有的覆蓋率上傳與測試工作流程 ([ab59ef6](https://github.com/cowcfj/save-to-notion/commit/ab59ef662610ca7aa4afa86b356b6434b7927975))

### 📝 文檔更新

- 更新 README 檔案內容以提供最新資訊。 ([6883550](https://github.com/cowcfj/save-to-notion/commit/6883550a0ef17c315113fe4b245361f90247465c))

### ♻️ 代碼重構

- 更新 DeepSource 設定檔中排除模式的定義語法 ([45a2a88](https://github.com/cowcfj/save-to-notion/commit/45a2a88c6bf5a7b00e796cfc7bcc0ea42648050c))

### 🧹 其他變更

- **deps-dev:** bump @rollup/plugin-node-resolve from 15.3.1 to 16.0.3 ([#157](https://github.com/cowcfj/save-to-notion/issues/157)) ([621e32d](https://github.com/cowcfj/save-to-notion/commit/621e32da1e4d8ce42c4cb2304050a0a6e2144f9c))
- **deps-dev:** bump lint-staged from 15.5.2 to 16.2.7 ([#159](https://github.com/cowcfj/save-to-notion/issues/159)) ([4e68539](https://github.com/cowcfj/save-to-notion/commit/4e6853970cc1e2f31b115f21a220cbb6c400a4c8))
- **deps-dev:** bump prettier from 3.6.2 to 3.7.4 ([#158](https://github.com/cowcfj/save-to-notion/issues/158)) ([b0e8735](https://github.com/cowcfj/save-to-notion/commit/b0e873569cb95b52ca1d72f6d93e8fef41c47371))
- **deps:** bump codecov/codecov-action from 4 to 5 ([#156](https://github.com/cowcfj/save-to-notion/issues/156)) ([509024a](https://github.com/cowcfj/save-to-notion/commit/509024aed0d79298b1920cb6aed3d172567b8595))
- force release to 2.14.4 ([e8c77c2](https://github.com/cowcfj/save-to-notion/commit/e8c77c2740140998fda8bf0927b05129c5fa59f3))
- 新增 DeepSource 測試與排除模式，並為 JavaScript 分析器配置文件覆蓋率、圈複雜度及問題過濾規則 ([47fcb1e](https://github.com/cowcfj/save-to-notion/commit/47fcb1eee51b629dbada624a94997bfa7723132a))
- 更新 release-please action 的擁有者。 ([829ded7](https://github.com/cowcfj/save-to-notion/commit/829ded79c807dfaf77bbc01e0c8c014c3c813253))
- 避免在 `release-please--` 分支上執行 CI 測試。 ([90cdb4b](https://github.com/cowcfj/save-to-notion/commit/90cdb4b4d6172f4cda3311b5dff8b67cc4653378))

## v2.14.3 - 2025-12-09

### 🧹 代碼品質與維護

- **DeepSource 修復**：修復了大量由 DeepSource 報告的靜態分析問題，包括：
  - 移除 `PerformanceOptimizer` 和 `ErrorHandler` 中的冗餘代碼與屬性
  - 改進 `imageUtils` 的 URL 處理安全性
  - 提升單元測試與 E2E 測試的可讀性與穩定性
- **代碼重構**：持續推進 ES6 模組化與註解優化

## v2.14.2 - 2025-12-08

### 🐛 Bug 修復

- **Build 流程修復**：修復 GitHub Actions 中 `release.yml` 腳本引用已不存在的目錄 `scripts/imageExtraction` 導致的構建失敗問題。

## v2.14.1 - 2025-12-08

### 📚 版本更新

- **更新版本號**：更新至 v2.14.1。

### 🐛 Bug 修復

- **DomConverter Imports 順序修正**：修正了 `DomConverter.js` 中 `MAX_TEXT_LENGTH` 變數宣告在 import 語句之前的問題，使其符合 ESM 規範。
- **DomConverter 嵌套連結處理**：修正了 `DomConverter.js` 在處理嵌套連結（如 `<a><b>Bold Link</b></a>`）時，連結無法正確應用到所有嵌套文本節點的問題。

### 🏗️ 架構與代碼清理

- **移除未使用的函式庫**：移除了專案中未使用的 `turndown.js` 相關檔案，減小專案體積。
- **移除冗餘目錄**：移除了已被 `imageUtils` 和 `ImageCollector` 取代的 `scripts/imageExtraction` 目錄。
- **Build 系統統一**：更新 `rollup.all.config.mjs` 和 `package.json`，實現透過單一命令同時構建和監聽 Content Script 與 Highlighter。

## v2.14.0 - 2025-12-07

### ♻️ 代碼清理與架構優化

#### 移除舊版內容提取邏輯

- **移除 Legacy Fallback**：完全移除 `background.js` 中長達 1200 行的舊版 `injectWithResponse` 內容提取邏輯。
- **統一使用 PageContentService**：現在所有的內容提取請求都通過 `PageContentService` 處理，確保行為一致且更易於維護。
- **移除 Feature Flag**：移除了 `USE_PAGE_CONTENT_SERVICE` 開關，標誌著從舊架構向新服務化架構遷移的完成。
- **依賴簡化**：移除了不再使用的 `PerformanceOptimizer` 全局依賴（在 background 環境中）。

### 🧪 穩定性驗證

- **全面回歸測試**：通過所有 117 個測試套件驗證，確保在移除舊邏輯後核心功能不受影響。

### 🐛 Bug 修復

- **Logger.warn 修正**：修復了 `Logger.warn` 錯誤地使用 `console.error` 的問題，恢復了正確的警告級別日誌記錄。

### 🏗️ 架構改進

#### 統一常量配置系統建立

- **新增配置模組目錄**：創建 `scripts/config/` 集中管理所有常量
  - `constants.js`：通用靜態常量（圖片驗證、內容質量、Notion API、日誌級別）
  - `selectors.js`：DOM 選擇器配置（封面圖、文章區域、CMS 內容、排除區域）
  - `patterns.js`：正則表達式模式配置（列表處理、圖片屬性、佔位符）
  - `features.js`：功能開關配置（核心功能、性能優化、實驗性功能）
  - `env.js`：環境檢測工具（運行環境、開發/生產模式）
  - `index.js`：統一導出入口
  - `README.md`：完整使用文檔和遷移計畫

### 📋 設計策略

#### 註釋同步策略

- **保留配置模組作為參考**：作為單一真實來源（Single Source of Truth）
- **暫時保留重複定義**：在傳統腳本中保留常量，添加註釋指向配置模組
- **制定5階段遷移計畫**：逐步採用 ES6 模組系統
  - 階段 1：建立配置模組 ✅
  - 階段 2：測試環境遷移
  - 階段 3：工具模組遷移
  - 階段 4：主腳本遷移
  - 階段 5：清理與優化

### 💡 設計原則

- **環境安全**：純 ES6 模組，不依賴 `window` 或 `document`
- **循環依賴預防**：配置模組作為依賴圖的葉子節點
- **多環境支持**：支持 Content Script、Background Script 和測試環境
- **功能開關**：支持漸進式發布和快速功能切換

### 🧪 驗證結果

- ✅ **874 個測試全部通過**（100% 通過率）
- ✅ **Lint 檢查通過**（0 錯誤，341 警告為既有問題）
- ✅ **構建驗證成功**（dist/highlighter-v2.bundle.js 正常生成）
- ✅ **零破壞性變更**（完全向後兼容）

### 📊 影響範圍

- **用戶體驗**：無變化，透明升級
- **功能**：完全兼容，無破壞性變更
- **可維護性**：大幅提升，為未來 ES6 模組化遷移奠定基礎
- **向後兼容**：✅ 完全兼容 v2.13.1

---

## v2.13.2 - 2025-12-05

### ♻️ 代碼重構

#### 圖片驗證邏輯統一

- **統一驗證入口**：將分散在 `AttributeExtractor`、`FallbackStrategies` 和 `background.js` 中的圖片驗證邏輯統一收斂至 `scripts/utils/imageUtils.js`。
- **相對路徑支持**：`ImageUtils.cleanImageUrl` 與 `isValidImageUrl` 新增對相對路徑（如 `/images/photo.jpg`）的完整支持，修復了部分網站圖片無法提取的問題。
- **消除重複代碼**：移除 `background.js` 中冗餘的 URL 清理與驗證邏輯，改為直接調用 `ImageUtils`，提升維護性。
- **測試覆蓋**：更新並通過所有相關單元測試，確保重構不影響現有功能。

---

## v2.13.1 - 2025-12-01

### ⚡ 效能優化

#### 標註工具按需注入

- **移除自動注入**：從 `manifest.json` 的 `content_scripts` 中移除 `dist/highlighter-v2.bundle.js` 的自動注入
  - 標註工具改為只在用戶需要時透過 `background.js` 程式化注入
  - 減少不必要的資源消耗，提升頁面載入效能
  - 避免在所有網頁自動載入 15KB 的標註腳本
- **保留程式化注入**：現有的 5 個注入觸發點完全保留
  - 用戶點擊「開始標註」按鈕
  - 頁面有保存的標註時自動恢復
  - Notion 頁面被刪除時清除標註
  - 提取內容時收集標註
  - 清除頁面標註時
- **向後兼容**：功能完全不受影響，用戶無感知升級

### 📊 效能提升

- **記憶體優化**：未使用標註功能的頁面不再載入標註腳本（節省 ~15KB）
- **頁面載入速度**：減少不必要的腳本載入時間
- **資源使用**：只在需要時才注入和初始化標註工具

### 🧪 測試驗證

- ✅ 所有 78 個測試套件通過（100% 通過率）
- ✅ ESLint 檢查通過，無新增警告
- ✅ 功能驗證：標註創建、恢復、清除、同步等功能全部正常

### 🛡️ 風險控制

- **零功能變更**：所有標註功能保持不變
- **完全向後兼容**：與 v2.13.0 完全兼容
- **回滾計劃**：如有問題可立即恢復自動注入

---

## v2.13.0 - 2025-11-30

### ✨ 重大更新

#### 標註工具欄模組化完成

- **全面模組化**：完成標註工具欄的 ES6 模組化重構，徹底解決雙重注入衝突問題。
- **架構優化**：將單一巨大的 `highlighter-v2.js` 拆分為結構清晰的模組化組件。
- **遺留代碼處理**：將舊版 `scripts/highlighter-v2.js` 重命名為 `scripts/highlighter-v2.legacy.js`，保留作為參考。

### 🐛 Bug 修復

#### 腳本注入與運行時優化

- **冗餘注入修復**：移除 `background.js` 中 `collectHighlights` 和 `clearPageHighlights` 的冗餘腳本注入，消除潛在衝突。
- **runtime.lastError 修復**：修正消息監聽器的響應邏輯，確保只在實際發送響應時返回 `true`，消除控制台警告。
- **初始化邏輯增強**：優化 `HighlighterV2` 的初始化檢查，防止在未就緒狀態下調用 API。

### 📝 文檔與維護

#### 已知限制說明

- **CSP 兼容性**：確認部分採用嚴格 Content Security Policy (CSP) 的網站（如 latepost.com）可能無法使用標註功能。這是由於網站安全策略限制了擴展腳本的執行，屬於已知限制。

### 🧪 測試驗證

- **單元測試**：全項目 2253 個測試通過 (100% 通過率)。
- **E2E 測試**：除已知 CSP 限制網站外，主要功能驗證通過。

---

## v2.12.0 - 2025-11-22

### 🐛 Bug 修復

#### HighlightManager 穩定性修復

- **Highlight API 兼容性**：修復 `'Highlight' is not defined` 錯誤，增加對原生 Highlight API 的安全檢查與回退機制。
- **Chrome API 安全存取**：修復 `chrome` 未定義錯誤，使用 `getSafeExtensionStorage` 確保在非擴充功能環境下的安全性。
- **無限循環修復**：修復 `getNodePath` 在處理無父節點的文字節點時可能導致的無限循環問題。

#### 代碼驗證與規範

- **URL 驗證優化**：修復 `isValidUrl` 中的 `void` 運算符使用及未使用的 `URL` 物件實例化警告。
- **ESLint 警告修復**：修復多處 `this` 上下文使用警告（`HighlightManager`、`PerformanceBenchmark`）。

### 🛡️ 安全性增強

#### 防禦性編程

- **Highlight API 防護**：增強對 `window.Highlight` 的安全檢查，防止第三方腳本污染導致的安全風險。
- **Storage API 存取控制**：強化 `chrome.storage` 的存取限制，確保僅在受信任的擴充功能環境中執行。

### ♻️ CI/CD 改進

#### Release Workflow 優化

- **流程整合**：合併 GitHub Release 創建步驟，減少代碼重複。
- **Context Access 修復**：修復 workflow 中的 context access 警告，提升流程穩定性。

### 🔧 代碼品質

- **Rollup 配置清理**：移除 `rollup.config.mjs` 中未使用的變數。
- **全面警告修復**：系統性修復 codebase 中的各類 ESLint 警告，提升代碼整潔度。

---

## v2.11.6 - 2025-11-22

### 🔧 技術改進

#### ES6 模組化重構

- **Highlighter 模組化**：將 `highlighter-v2.js` (2,425 行) 重構為 9 個獨立 ES6 模組
  - **核心模組**：`Range.js`、`HighlightManager.js`
  - **工具模組**：`color.js`、`dom.js`、`validation.js`、`path.js`、`textSearch.js`、`domStability.js`
  - **入口模組**：`index.js`（整合所有模組並設置全局 API）
  - 位置：`scripts/highlighter/`（新目錄結構）
  - 原始文件保留（向後兼容）

#### Terser 壓縮優化

- **Rollup 構建配置**：新增 `rollup.config.mjs` 配置文件
  - 工具：**Rollup** + **@rollup/plugin-terser**
  - 環境區分：`NODE_ENV=production` 觸發壓縮
  - Source map：開發環境 inline，生產環境 external
- **壓縮配置**：
  - 保留 `console.log`（調試用）
  - 移除 `debugger` 和註釋
  - 保留關鍵全局變數（`HighlighterV2`、`Logger`、`StorageUtil`）
- **壓縮成果**：
  - Bundle 大小：166KB → **15KB** (-91%)
  - gzip 預估：~40KB → ~5-7KB (-85%)
  - Source map：70KB (external)
  - Build 時間：~216ms (生產)、~55ms (開發)

#### NPM Scripts 新增

- `build:prod`: 生產環境構建（壓縮）
- `build:watch`: 開發環境實時編譯
- `dev`: 開發模式別名

### 🐛 Bug 修復

#### Badge 顯示問題

- **問題**：頁面重載後 Extension badge (✅) 不自動顯示
- **原因**：重構時遺漏 `chrome.runtime.sendMessage({action: 'checkPageStatus'})` 調用
- **修復**：在 `index.js` 初始化後添加 checkPageStatus 通知
- **驗證**：手動測試通過，badge 立即顯示

### 🧪 測試與驗證

#### 單元測試

- ✅ **138/138 測試通過**（100% 通過率）
- ✅ 所有 highlighter 相關測試覆蓋
- ✅ 執行時間：~3.8 秒

#### 系統化遺漏檢測

- **Chrome API 調用對比**：
  - `sendMessage`: 7 處（舊）→ 2 處（新）+ 5 處 UI 功能（保留）
  - `storage`: StorageUtil 處理
  - `addEventListener`: 核心事件已提取
- **結論**：僅 1 個遺漏（badge 更新），已修復 ✅

#### 手動測試（Chrome Extension）

- ✅ 標註功能正常（創建、刪除、顏色切換）
- ✅ 重載後標註保留
- ✅ 同步到 Notion
- ✅ Badge 自動顯示
- ✅ 壓縮版本運作正常
- ✅ Console 無錯誤

### ♻️ CI/CD 改進

#### GitHub Actions 更新

- **test.yml** 新增生產構建驗證步驟：
  - 執行 `npm run build:prod`
  - 驗證 bundle 文件存在
  - 檢查 bundle 大小 < 50KB
  - 確保壓縮有效

### 📚 文檔更新

#### 新增文檔

- **重構最佳實踐指南**（`internal/guides/REFACTORING_BEST_PRACTICES.md`）：
  - 6 條核心規則
  - 完整檢查清單（重構前/中/後）
  - 實用工具腳本
  - 基於真實案例（highlighter 重構）
- **經驗教訓文檔**（artifacts/`refactoring_lessons_learned.md`）
- **遺漏檢測報告**（artifacts/`refactoring_gap_analysis.md`）
- **Release Notes v2.11.6**（artifacts/`release_notes_v2.11.6.md`）

#### 更新文檔

- **README.md**：
  - 添加構建流程說明
  - 更新項目結構（反映模組化）
  - 新增開發命令參考
- **AGENTS.md**：
  - 添加「大型代碼重構」章節
  - 6 條核心規則快速參考

### 📁 文件變更

#### 新增

- `rollup.config.mjs` - Rollup 配置
- `scripts/highlighter/` - 9 個模組文件
- `dist/highlighter-v2.bundle.js` - 壓縮版 bundle (15KB)
- `dist/highlighter-v2.bundle.js.map` - Source map
- `internal/guides/REFACTORING_BEST_PRACTICES.md` - 重構指南

#### 修改

- `manifest.json` - 指向 `dist/highlighter-v2.bundle.js`
- `package.json` - 新增 build scripts
- `.github/workflows/test.yml` - 添加 build 驗證
- `README.md` - 更新開發說明和項目結構
- `AGENTS.md` - 添加重構章節

#### 保留（向後兼容）

- `scripts/highlighter-v2.js` - 原始文件未刪除

### 📊 影響範圍

- **用戶體驗**：無變化，透明升級
- **功能**：完全兼容，無破壞性變更
- **性能**：初次載入時間減少 ~58%（166KB → 15KB）
- **可維護性**：大幅提升，模組化設計
- **向後兼容**：✅ 完全兼容 v2.11.5

### 🛡️ 安全性

- **無安全變更**：功能邏輯完全相同
- **代碼品質**：通過所有測試和 lint 檢查

---

## v2.11.5 - 2025-11-20

### ✨ 新功能

- **Popup 腳本注入強化**：在內容提取前主動注入 `utils.js`，確保工具函數可用，並新增腳本注入錯誤處理機制。
- **彈窗對話框改進**：將原生 `confirm` 對話框替換為自訂模態對話框，提升用戶體驗與視覺一致性。
- **日誌功能開關**：新增日誌功能的開關檢查，支援手動啟用日誌記錄和開發模式標記。

### 🐛 Bug 修復

#### 測試與日誌系統

- **Logger 模擬邏輯修正**：修正 Logger 模擬邏輯，確保測試環境中的 console 使用符合預期。
- **測試環境增強**：添加緩存控制函數以支持測試隔離和性能優化。
- **Node.js 20.x 相容性**：調整測試環境變數及配置以避免內存問題，優化 Jest 參數以改善性能和穩定性。
- **背景日誌發送邏輯**：改進背景日誌發送邏輯，消費 lastError 以避免未處理錯誤警告。
- **日誌旗標處理**：正規化日誌啟用旗標處理，確保字串 'false' 被正確忽略。

#### 圖片處理與 URL 驗證

- **AttributeExtractor URL 驗證**：修正 `_isValidImageUrl` 內使用 `new URL(url)` 僅為副作用的寫法，若宿主環境支援 `URL.canParse` 會優先使用零配置驗證，僅在必要時建立 `URL` 實例並保留相對路徑容錯，避免 ESLint `no-new` 類警告。
- **ImageExtractor 回退策略載入**：新增 `resolveFallbackStrategies()`，優先透過 CommonJS 取得 `FallbackStrategies`，若模組尚未注入則回退至 `globalThis/window`，並受 `enableFallbacks` 控制，解決 `'FallbackStrategies' is not defined` 的 ESLint 警告且避免背景/picture/noscript 提取在不同環境下失效。
- **SrcsetParser 解析優化**：優化圖片提取流程並擴充全域回退策略。
- **圖片提取方法靜態化**：將 `_extractFromSrcset` 和 `_extractFromAttributes` 方法改為靜態方法，並更新測試用例以反映此變更。

#### 其他修復

- **正則表達式修正**：修正正則表達式以支持全局和Unicode標誌。
- **遷移狀態存取**：修正存取 `chrome.storage` 的方式，確保在 Chrome 環境中正確讀取和設置遷移狀態。
- **變數初始化**：將多個變數初始化為 null，避免未定義錯誤，提高代碼穩定性。
- **日誌別名修正**：修正日誌別名以避免與全域變量衝突，並簡化代碼結構 (#112)。
- **錯誤處理與重試邏輯**：修正重試判斷函數的調用方式，確保正確上下文；簡化錯誤處理和重試管理器中的方法調用。

### ♻️ 代碼重構

#### 測試代碼優化

- **模態對話框事件監聽器**：簡化清除標註的模態事件監聽器，優化事件處理邏輯。
- **DOM 操作錯誤處理**：移除 expand helper 中 DOM 操作周圍不必要的 try/catch 塊（保留點擊事件）。
- **空函數註釋**：在測試設置和 console mocks 的空函數體中添加 `/* no-op */` 註釋以提高清晰度。
- **錯誤變數處理**：在測試 catch 塊中忽略未使用的錯誤變數，並清理測試全域指令。
- **測試清理邏輯**：簡化測試清理間隔清除邏輯，改用可選鏈接操作符。
- **測試代碼風格**：更新測試文件以使用模板字面量和簡潔方法語法。

#### 代碼結構優化

- **URL 變數命名**：更新 URL 正規化邏輯中的變數名稱，改善代碼可讀性。
- **URL 正規化日誌**：改善 URL 正規化錯誤日誌記錄和代碼風格。
- **靜態方法調用**：使用簡寫語法和靜態方法調用，簡化代碼結構。
- **批處理邏輯優化**：優化批處理邏輯，修正 batchQueue 提取方式並新增 destroy() 方法以清理資源。
- **性能優化器資源管理**：移除預熱超時控制欄位，優化性能優化器的資源管理。
- **Notion 區塊驗證**：明確檢查 Notion 區塊內容字段的存在性，優化驗證邏輯。

### 🧪 測試改進

- **高級工具測試更新**：更新 advanced utility tests，提升測試覆蓋率。
- **URL.canParse 測試**：新增 `URL.canParse` 快速路徑的單元測試，覆蓋成功與回退兩種分支，確保在不同瀏覽器與 JSDOM 環境皆能保持既有行為。
- **整合測試**：新增實驗性整合測試，暫時忽略有問題的單元測試。
- **批處理測試**：新增具備重試與失敗統計的批處理封裝測試，驗證其功能。
- **遷移方法測試**：將 migrateSpanToRange 方法設為靜態，並更新相關調用與測試。

### 📦 依賴更新

- **chore(deps-dev)**: bump jest-environment-jsdom from 29.7.0 to 30.2.0
- **chore(deps-dev)**: bump puppeteer from 24.25.0 to 24.30.0
- **chore(deps-dev)**: bump webpack-cli from 5.1.4 to 6.0.1
- **chore(deps)**: bump js-yaml
- **chore(deps)**: bump actions/download-artifact from 4 to 6
- **chore(deps)**: bump actions/github-script from 7 to 8

### 🔧 維護與配置

- **Dependabot 配置**：新增 dependabot 配置文件以自動管理依賴更新。
- **ESLint 配置簡化**：移除未使用的 ESLint 配置，簡化代碼結構 (#110)。
- **ESLint 命令優化**：移除 eslint 命令中明確的 `.js` 擴展名。

### 📊 影響範圍

- **穩定性提升**：改善測試環境穩定性，提升 Node.js 20.x 相容性。
- **向後兼容**：完全兼容 v2.11.4 及更早版本。
- **開發體驗**：優化日誌系統、錯誤處理與測試流程，提升開發效率。
- **代碼品質**：大幅度代碼重構與靜態分析警告修復，提升可維護性。

---

## v2.11.4 - 2025-11-15

### 🐛 Bug 修復

#### 防止重複注入錯誤

- **修復 `safeLogger` 重複宣告錯誤**：解決 `Uncaught SyntaxError: Identifier 'safeLogger' has already been declared` 錯誤
  - 將防重複注入檢查提前到檔案開頭，在 `safeLogger` 宣告之前執行
  - 使用 `window.__NOTION_UTILS_LOADED__` 標記追蹤載入狀態
  - 確保 `utils.js` 被重複注入時不會產生語法錯誤
  - 提升在複雜頁面環境下的腳本注入穩定性

### 📊 影響範圍

- **穩定性提升**：解決在某些網站上可能出現的腳本重複注入錯誤
- **向後兼容**：完全兼容 v2.11.3 及更早版本
- **用戶體驗**：減少控制台錯誤訊息，提升擴充功能可靠性

### 🛡️ 安全性

- **防禦性編程**：增強對重複腳本注入的容錯能力
- **錯誤預防**：在問題發生前就阻止重複宣告

### 🧪 測試

- ✅ 所有 608 個 utils 相關測試通過（100% 通過率）
- ✅ ESLint 檢查通過，無新增警告
- ✅ 重複載入測試驗證通過

---

## v2.11.3 - 2025-11-15

### 🐛 Bug 修復

#### 遷移系統錯誤處理增強

- **錯誤頁面遷移容錯**：修復 `migrateLegacyHighlights` 函數中的 `Frame with ID 0 is showing error page` 錯誤
  - 在遷移前檢查標籤頁有效性，跳過錯誤頁面（`chrome-error://`）
  - 改善 catch 區塊錯誤處理，使用 `isRecoverableInjectionError` 判斷可恢復錯誤
  - 可恢復錯誤（標籤已關閉、錯誤頁面等）降級為警告，避免中斷流程
  - 僅對非可恢復錯誤輸出完整錯誤日誌
  - 提升在網路錯誤、標籤關閉等場景下的穩定性

### 📊 影響範圍

- **穩定性提升**：用戶在錯誤頁面或標籤關閉時不再看到錯誤提示
- **向後兼容**：完全兼容 v2.11.2 及更早版本
- **用戶體驗**：減少不必要的錯誤訊息，提升操作流暢度

### 🛡️ 安全性

- **防禦性編程**：增強對異常標籤頁狀態的容錯能力
- **錯誤分類**：明確區分可恢復錯誤與嚴重錯誤

---

## v2.11.2 - 2025-11-15

### 🐛 Bug 修復

#### 腳本注入錯誤處理增強

- **錯誤頁面注入容錯**：修復 `Frame with ID 0 is showing error page` 錯誤導致的流程中斷
  - 擴展 `isRecoverableInjectionError()` 函數，新增錯誤頁面相關模式識別
  - 新增模式：`is showing error page`、`ERR_NAME_NOT_RESOLVED`、`ERR_CONNECTION_REFUSED`、`ERR_INTERNET_DISCONNECTED`、`ERR_TIMED_OUT`、`ERR_SSL_PROTOCOL_ERROR`
  - 錯誤自動降級為警告而非異常，避免中斷用戶操作流程
  - 改善在網路錯誤、DNS 解析失敗、SSL 錯誤等場景下的穩定性

### 📊 影響範圍

- **穩定性提升**：用戶在錯誤頁面點擊擴展圖標不再看到錯誤提示
- **向後兼容**：完全兼容 v2.11.1 及更早版本
- **用戶體驗**：減少不必要的錯誤訊息，提升操作流暢度

### 🛡️ 安全性

- **防禦性編程**：增強對異常頁面狀態的容錯能力
- **錯誤分類**：明確區分可恢復錯誤與嚴重錯誤

---

## v2.11.1 - 2025-11-14

### 🔧 代碼品質改進

#### imageUtils.js 重構與安全增強

- **函數模組化重構**：
  - 將 `extractImageSrc` 大型函數（93行）拆分為 6 個獨立子函數
  - `extractFromSrcset()`：處理響應式圖片（srcset 屬性）
  - `extractFromAttributes()`：遍歷懶加載與標準屬性
  - `extractFromPicture()`：處理 `<picture>` 元素
  - `extractFromBackgroundImage()`：提取 CSS 背景圖片
  - `extractFromNoscript()`：回退到 noscript 標籤
  - 提升可讀性、可測試性與可維護性

- **魔術數字重構**：
  - 抽取硬編碼常數為具名常數 `IMAGE_VALIDATION_CONSTANTS`
  - `MAX_URL_LENGTH: 1500`：Notion API URL 長度限制
  - `MAX_QUERY_PARAMS: 10`：查詢參數數量上限
  - `MAX_BG_URL_LENGTH: 2000`：背景圖片 URL 長度限制（ReDoS 防護）
  - 便於未來調整與配置管理

- **ReDoS 安全修復**：
  - 為 `extractFromBackgroundImage()` 添加 URL 長度檢查（2000 字符上限）
  - 防止超長 URL 觸發正則表達式回溯攻擊（ReDoS）
  - 保護擴充功能免受惡意構造的背景圖片 URL 攻擊

- **日誌規範合規**：
  - 移除生產環境 `console.warn`（第 156 行）
  - 改用 `Logger.warn()` 統一日誌系統
  - 符合專案日誌規範要求

### 🧪 測試覆蓋率提升

#### 新增邊界條件測試套件

- **新增測試文件**：`tests/unit/imageUtils.boundary.test.js`（55 個測試用例）
- **測試覆蓋範圍**：
  - **URL 長度邊界**：1500 字符臨界值測試
  - **查詢參數邊界**：10 個參數臨界值測試
  - **畸形輸入處理**：空字符串、特殊字符、無效格式
  - **srcset 解析邊界**：無描述符、混合條目、data: URL 過濾
  - **多層回退策略**：srcset → 屬性 → picture → background → noscript
  - **ReDoS 防護驗證**：超長 URL 拒絕測試
  - **空值與異常處理**：null、undefined、非字符串輸入
  - **整合測試**：完整回退鏈驗證

- **測試結果**：
  - ✅ 55/55 測試用例通過（100% 通過率）
  - ✅ 全專案 72 測試套件，1893 測試（100% 通過率）
  - ✅ 執行時間：46.7 秒

### 📊 影響範圍

- **功能無變更**：本次為程式碼品質提升，不影響用戶可見功能
- **向後兼容**：完全兼容 v2.11.0 及更早版本
- **安全增強**：修復 ReDoS 安全風險
- **可維護性提升**：函數模組化、常數化、測試覆蓋完整

### 🛡️ 安全性

- **ReDoS 防護**：防止正則表達式拒絕服務攻擊
- **輸入驗證增強**：嚴格的 URL 長度與格式檢查
- **日誌安全**：統一日誌系統，避免敏感信息洩露

---

## v2.11.0 - 2025-11-14

### ✨ 新功能

- **擴展保存目標選擇**：資料來源選擇器現在支援同時搜尋頁面（page）和數據庫（data_source），並智能排序優先顯示工作區直屬項目。
- **類型標識與視覺層級**：添加類型圖標（📊 數據庫、📄 頁面）和工作區標記，幫助用戶快速識別保存目標的類型和位置。
- **智能結果限制**：從顯示 100 個優化為 50 個最相關的保存目標，減少選擇過載。
- **Leaf Page 智能識別**：使用啟發式規則自動標記可能的 leaf pages（無子項頁面），並添加綠色 "📄 Leaf" 標記。
- **Parent 路徑顯示**：顯示每個項目的父級類型（📁 工作區、📄 子頁面、📊 資料庫項目），幫助用戶理解項目位置。

### 🔧 改進（v2 優化）

- **優化排序邏輯**：
  - ①數據庫優先（所有數據庫，不限 parent 類型）
  - ②頁面按啟發式排序：page_id parent 優先（更可能是 leaf） > data_source_id parent > workspace parent（更可能是容器）
  - ③移除最近編輯時間排序，避免干擾 leaf page 篩選
- **增加顯示數量**：從 50 個增加到 100 個保存目標，充分利用 Notion API 限制。
- **API 效率優化**：移除 filter 參數，單次 API 調用獲取所有類型，客戶端智能篩選（性能影響 < 5ms）。
- **向後兼容性**：完全兼容現有 data_source 選擇，自動默認未指定類型為 data_source。

### 🔄 改進（v3 優化：容器頁面優先）

- **反轉頁面篩選邏輯**：
  - 優先顯示容器頁面（workspace 直屬頁面），適合作為保存網頁的目錄
  - 排除深層頁面（page_id parent），這些通常是已保存的網頁內容
  - 更符合實際使用場景：頂層容器 > 數據庫子項 > 深層子頁面
- **智能容器識別**：
  - 將 `isLikelyLeafPage()` 改為 `isLikelyContainerPage()`，反轉啟發式邏輯
  - workspace 直屬頁面更可能是容器/目錄（準確度 70-80%）
  - 深層頁面（page_id parent）更可能是已保存的內容
- **優化排序規則（v3）**：
  - ①數據庫優先（所有數據庫，不限 parent）
  - ②容器頁面優先（workspace parent > data_source_id parent > page_id parent）
  - ③移除時間排序，確保分類清晰
- **視覺標記更新**：
  - "📄 Leaf" 標記改為 "📁 容器" 標記（橙色 #fef5e7）
  - 更清晰地標識適合作為保存目錄的頁面

### 🐛 Bug 修復

- **修正 parent 類型顯示**：
  - 添加對 `database_id` 類型的支持（舊版 API 命名）
  - 添加對 `block_id` 類型的支持（顯示為「🧩 區塊項目」）
  - 改進未知類型的顯示：從「❓ 未知」改為「❓ 其他 (類型名稱)」
  - 添加日誌記錄未知類型，便於調試和追蹤
- **解決「未知」顯示問題**：
  - 有些數據庫的 parent 類型為 `database_id` 或 `block_id`
  - 現在這些類型都有明確的圖標和名稱顯示
  - 提升用戶體驗，減少困惑

### 🚀 改進（v4.4 優化：基於 schema/properties 精確篩選）

- **精確識別保存目的地數據庫**：
  - 新增 `hasUrlProperty()` 函數，檢查數據庫 schema 是否有 URL 屬性
  - 有 URL 屬性的數據庫：很可能用於保存網頁（如「待辦」、「稍後閱讀」）
  - 準確度：90%+（基於 schema，非啟發式）
- **排除已保存網頁**：
  - 新增 `isSavedWebPage()` 函數，識別已保存的網頁
  - 判斷依據：object=page 且 parent=data_source_id 且 properties.URL 存在
  - 減少干擾項，提升列表清晰度
- **重新設計5層優先級**：
  - 第1層：**workspace 頁面**（幾乎必定是分類頁面）⭐ 提升到首位
  - 第2層：**有 URL 的數據庫**（保存網頁的目的地）⭐ 新標準
  - 第3層：**分類頁面**（page_id parent 的頁面）
  - 第4層：**其他數據庫**（無 URL 屬性的數據庫）
  - 第5層：**其他頁面**（保持原有）
- **性能影響評估**：
  - 無額外 API 調用（Search API 已返回 schema 和 properties）
  - schema 檢查：< 0.5ms（遍歷 properties 對象）
  - 總處理時間：< 3ms（與 v4.3 相同）
- **準確度提升**：
  - URL 數據庫識別：90%+（基於實際 schema）
  - 已保存網頁排除：70-80%（properties 可能不完整）
  - 分類頁面識別：保持 70-80%（啟發式）

### 🚀 改進（v4.3 優化：調整優先級，移除時間排序）

- **分類頁面優先級提升**：
  - 將分類頁面從第4層提升到第3層（優先於其他數據庫）
  - 分類頁面位置：從 40-70位 → 30-50位
  - 查找速度進一步提升 30%
- **其他數據庫優先級降低**：
  - 從第3層降低到第4層（低於分類頁面）
  - 原因：分類頁面更常用於組織內容，應優先顯示
- **完全移除時間排序**：
  - 移除所有層級的時間排序（第3、4、5層）
  - 原因：時間排序會干擾分類頁面的查找
  - 保持 API 返回順序，提供更穩定的顯示結果
- **優化後的5層優先級**：
  - 第1層：workspace 數據庫（保持不變）
  - 第2層：workspace 頁面（保持不變）
  - 第3層：**分類頁面**（page_id parent）⭐ 從第4層提升
  - 第4層：**其他數據庫**（所有非 workspace 的數據庫）⭐ 從第3層降低
  - 第5層：其他頁面（data_source_id parent，保持不變）
- **日誌順序優化**：
  - 更新日誌輸出順序，反映新的優先級
  - 便於追蹤分類頁面的優先顯示效果

### 🚀 改進（v4.2 優化：5層優先級，識別分類頁面）

- **識別分類頁面**：
  - 新增「分類頁面」概念：parent 為 page_id 的頁面（如「電影」、「閱讀」等）
  - 這些頁面介於 workspace 頁面和深層頁面之間，通常作為內容分類使用
  - 例如：「電影」頁面（parent: 「文化藝術」）→ 下有「法國電影」、「中國電影」等子頁面
- **5層優先級分層**：
  - 第1層：workspace 數據庫（最優先）
  - 第2層：workspace 頁面（次優先）
  - 第3層：其他數據庫（補充，按時間排序）
  - 第4層：**分類頁面**（page_id parent，可能有子項）⭐ 新增
  - 第5層：其他頁面（data_source_id parent，最低優先級）
- **視覺標記增強**：
  - 新增 "🗂️ 分類" 綠色標記（#e6f4ea）
  - 幫助用戶快速識別分類頁面
  - 與 "📁 容器"（橙色）和 "工作區"（藍色）標記區分
- **啟發式判斷**：
  - 新增 `isLikelyCategoryPage()` 函數
  - 使用 parent.type === 'page_id' 作為判斷依據
  - 準確度：70-80%（無需額外 API 調用）
- **優先級提升效果**：
  - 分類頁面從第5層（80-100位）提升到第4層（40-70位）
  - 大幅提升分類頁面的可見性和可訪問性
  - 例如「電影」頁面現在會出現在前半部分

### 🚀 改進（v4.1 優化：4層優先級，保留所有項目）

- **明確的4層優先級分層**：
  - 第1層：workspace 數據庫（最優先，適合作為資料庫條目保存）
  - 第2層：workspace 頁面（次優先，適合作為容器目錄保存）
  - 第3層：其他數據庫（補充，包括所有非 workspace 的數據庫，按最近編輯時間排序）
  - 第4層：其他頁面（最低優先級，包括所有非 workspace 的頁面，按最近編輯時間排序）
- **包容性過濾策略**：
  - 保留所有數據庫（data_source 類型），無論 parent 類型
  - 保留所有頁面（page 類型），無論 parent 類型
  - 不排除任何項目，確保用戶能找到所有可能的保存目標
  - 通過優先級分層實現智能排序，workspace 項目始終在前
- **智能時間排序**：
  - 僅對第3層（其他數據庫）和第4層（其他頁面）使用時間排序
  - 第1、2層保持 API 返回順序，確保 workspace 項目始終在前
  - 性能影響：< 3ms（客戶端分層和排序）
- **修正邏輯問題（v4 → v4.1）**：
  - 移除 `isLeafPage()` 函數（會錯誤排除 data_source_id parent 的數據庫）
  - data_source 類型永遠不排除（無論 parent 是什麼）
  - page 類型也不排除（無法通過 parent type 精確判斷是否有子項）
  - 通過優先級分層代替排除策略，更符合實際需求

### 📖 文檔改進

- **用戶指南新增**：添加「如何獲取 Notion ID」完整章節
  - 📄 Page ID 獲取方法（從 URL 和分享連結）
  - 📊 Database ID 獲取方法（全頁面模式和分享連結）
  - 🛠️ 手動輸入 ID 的使用說明
  - ❓ Page 和 Database 的區分指南
- **設定頁面優化**：
  - 在 "Notion Data Source ID" 欄位下方添加友好提示
  - 提供指向用戶指南的快速連結
  - 說明手動輸入 ID 作為下拉選單和搜尋的備選方案

### 🛠️ 技術改進

- **支援 page 類型 parent**：background.js 現在支援將內容保存為頁面的子頁面（page_id）或數據庫條目（data_source_id）。
- **類型持久化**：新增 `notionDataSourceType` 存儲字段，記錄選擇的保存目標類型。
- **啟發式判斷函數演進**：
  - v2：`isLikelyLeafPage()` 判斷深層頁面（page_id parent）
  - v3：改為 `isLikelyContainerPage()` 判斷容器頁面（workspace parent）
  - v4：新增 `isLeafPage()` 嘗試排除 leaf pages（後發現邏輯錯誤）
  - v4.1：移除 `isLeafPage()`，保留 `isLikelyContainerPage()` 用於視覺標記
  - v4.2：新增 `isLikelyCategoryPage()` 識別分類頁面（page_id parent）
  - v4.4：新增 `hasUrlProperty()` 和 `isSavedWebPage()` 基於 schema/properties 判斷
- **篩選邏輯演進（v4.4）**：
  - 基於 schema/properties 精確分類，不再僅依賴啟發式規則
  - 新增 URL 數據庫識別（檢查 schema 中的 URL 類型屬性）
  - 新增已保存網頁排除（檢查 properties 中的 URL 屬性）
  - 重新設計優先級：workspacePages → **urlDatabases** → categoryPages → otherDatabases → otherPages
  - workspace 頁面提升到第1層（最高優先級）
  - 性能保持：< 3ms（schema/properties 檢查開銷可忽略）
- **改進日誌（v4.4）**：
  - 更新日誌輸出，反映新的5層結構
  - 添加「URL 數據庫」統計
  - 添加「排除已保存網頁」計數
  - 便於追蹤精確篩選的效果
- **視覺系統擴展**：
  - 新增 `.category-badge` CSS 類（綠色系）
  - 與現有的 `.workspace-badge` 和 `.container-badge` 形成完整體系
  - 三色標記系統：藍色（workspace）、橙色（容器）、綠色（分類）

### 🛡️ 錯誤處理與腳本注入

- **錯誤處理模組動態載入**：為錯誤處理模組與 RetryManager 增加動態載入與初始化守衛，避免在非預期環境中載入失敗，並統一錯誤日誌格式與統計欄位。
- **重構重試邏輯**：將可重試 HTTP 狀態碼與網路錯誤判斷提取為常數與輔助函數，強化邊界檢查並簡化 `_shouldRetryNetworkError`、`ErrorHandler` 的分支邏輯。
- **ScriptInjector 輔助函數**：新增腳本注入輔助函數，專門處理 `chrome-extension://` 等受限網址與注入失敗情境，提供更安全的錯誤處理與一致的日誌輸出（PR #101）。

### 🧪 測試與代碼品質

- **高亮模組重構**：將多個高亮相關方法（如 `deserializeRange`、HighlightManager 方法）改為靜態方法，移除多餘的確認對話框，並新增 `isValidNonEmptyString` 工具函數，用於嚴格驗證非空字串輸入，提升可重用性與可測性。
- **PerformanceOptimizer 與工具函數清理**：將 `_analyzeSystemPerformance` 等方法簡化為同步/靜態實作，移除不必要的 async 標記與全域 Logger 依賴，並以 Promise 包裝獲取 API Key 等流程，使 async/await 調用鏈更一致。
- **DeepSource 警告修復**：
  - 移除多餘的錯誤參數與空 catch 變數，統一錯誤物件日誌格式（包含原始 error），避免靜態分析警告。
  - 使用物件屬性速記語法、調整 `use strict` 位置與輔助函數命名（例如清理圖片 URL 函數），提升代碼可讀性與一致性。
- **內容與測試細節調整**：更新標註恢復腳本與頁面複雜度檢測的錯誤處理邏輯，修正覆蓋率保存流程的小問題，並統一測試文件中的中文註釋用詞，讓測試描述更清晰易懂。

## v2.10.3 - 2025-11-10

### ✨ 新功能

- **存儲使用儀表板**：Options 頁面新增 `getStorageUsage`，即時計算 chrome.storage.local 的用量、標註頁面與設定數量，並提供刷新按鈕與風險提示，方便在清理前評估空間狀況。

### 🔄 穩定性與韌性

- **CMS 與清單回退**：新增 `cachedQuery`、Drupal/WordPress 感知的內容搜尋以及大型列表 fallback，並串接選擇性圖片擴展與批次處理，讓 WordPress、技術文件與 CLI 手冊在 Readability 失敗時仍能擷取正文與配圖。
- **非同步流程 Promise 化**：背景腳本、ScriptInjector 與 StorageUtil 移除多餘的 `async` 包裝，統一以 Promise 形式處理 chrome.storage 與腳本注入，並加入安全的 Logger 啟用守衛，降低未處理拒絕與 race condition。

### 🐛 Bug 修復

- **標註工具欄切換**：最小化按鈕改為依據當前狀態在展開/最小化之間切換，避免狀態不一致並修正 ESLint `no-unused-vars` 警告。
- **URL 與圖片清理**：`normalizeUrl`、`cleanImageUrl` 及圖片代理處理全面改用 `URL` 物件並在失敗時回傳 `null`，避免背景流程在遇到截斷或代理鏈接時崩潰。

### 🧪 測試與相容性

- 新增高亮工具欄狀態切換、StorageUtil、ScriptInjector、性能優化器與 Readability 回退等多組測試，確保 Promise 化調整與新回退流程皆有覆蓋並保持 100% 通過率。

## v2.10.2 - 2025-11-05

### 🐛 Bug 修復

- **空標註記錄處理**：當頁面無任何標註時，改為刪除 `highlights_*` 記錄而非保存空陣列，避免儲存空間被空資料佔用（`saveToStorage` 行為修正）。
- **Open in Notion 顯示條件**：優化按鈕顯示邏輯，只要頁面已保存即顯示，並為舊資料自動生成 `notionUrl` 回退。

### 🔄 穩定性與韌性

- **自動初始化體驗**：若偵測到已保存標註，頁面載入時自動初始化並在恢復完成後自動隱藏工具欄（用戶未主動展開時）。

### 🧪 測試與相容性

- **Highlight API 兼容性測試**：補齊 Highlight API 存在/不存在情境下的初始化行為測試。
- **存儲最佳化測試**：新增針對 `serializeRange` 不重複保存文本與遷移節省空間的驗證。

### 📌 影響

- 完全向後兼容 v2.10.1；改善長頁/動態頁中的工具欄穩定性，並降低空資料佔用儲存的風險。

## v2.10.1 - 2025-11-03

### 🐛 Bug 修復

#### 遷移系統穩定性改進

- **無縫遷移重試機制**：為舊版標註遷移功能增加重試邏輯，處理遷移過程中的錯誤並返回失敗結果，提升遷移成功率
- **變數初始化修復**：修復多個函數中的變數初始化問題，避免未定義錯誤
  - 初始化 `result` 變數在聲明時
  - 初始化 `blocks` 變數在使用前
  - 初始化回調變數為 null
- **錯誤處理優化**：將 StorageUtil 的錯誤處理從拋出異常改為返回拒絕的 Promise，提升錯誤處理一致性

#### 圖片驗證邏輯修復

- **緩存統計計算修正**：修復圖片 URL 驗證緩存的命中率計算邏輯，確保統計數據準確性
- **文本驗證邏輯改進**：增強文本範圍驗證，確保長度和內容匹配，並增強錯誤日誌記錄

#### DOM 穩定性優化

- **waitForDOMStability 方法同步化**：將方法從 async 轉為同步，提升性能並簡化邏輯
- **節點遍歷條件修正**：修復遍歷節點時的條件判斷，避免無效操作
- **MutationObserver 模擬優化**：移除不必要的變數並優化邏輯

### 🔧 代碼品質改進

#### 圖片驗證重構

- **LRU 緩存策略實現**：重構圖片 URL 驗證邏輯，增加 LRU 緩存策略並改進配置常量
- **配置常量優化**：增加配置常量並改進錯誤處理，提升代碼可維護性

#### 工具函數優化

- **clearHighlights 方法改進**：改進錯誤處理與性能，處理 undefined 輸入並優化清除操作
- **Logger 註解修正**：修正安全 Logger 的空函數註解，提升可讀性

#### 調試函數清理

- **維護函數移除**：移除清空圖片 URL 驗證緩存和獲取緩存統計信息的調試函數
- **代碼清理**：移除不必要的註解和空行，優化代碼可讀性

### ✨ 新功能

#### DOM 穩定性增強

- **waitForDOMStability 自訂化**：支援自訂容器和穩定性閾值，提供更靈活的 DOM 穩定性檢測
- **靜態方法優化**：將相關方法設為靜態，提升可用性和性能

#### API 兼容性增強

- **Highlight API 支持檢查**：增強對 Highlight API 的支持，添加兼容性測試和錯誤處理
- **Chrome API 回退處理**：增強 Chrome API 檢查，確保在 API 不可用時提供適當回退
- **樣式初始化改進**：添加 Highlight API 支持檢查及錯誤處理

#### ESLint 配置更新

- **全局變量配置**：更新 ESLint 配置，添加 Highlight 和 CSS 為全局變量

### 🧪 測試改進

#### Jest 配置優化

- **ES 模組轉換**：增加對 node_modules 中 ES 模組的轉換配置，提升測試兼容性

#### 測試實例加載修正

- **類實例化問題修復**：修正測試實例加載方式，避免類實例化問題
- **原始模組測試支持**：添加對原始模組的測試實例加載

### 🔄 效能改進

#### 日誌一致性優化

- **統一日誌記錄**：增強日誌一致性，重構性能優化器初始化邏輯

## v2.10.0 - 2025-10-31

### 🔧 版本管理改進

#### 版本對齊與硬編碼移除

- **版本統一**：將所有配置檔案和對外文檔的版本號統一對齊至 v2.10.0
  - 配置檔案（manifest.json、package.json）使用純數字格式「2.10.0」
  - 對外文檔和 UI 顯示統一使用「v2.10.0」格式（帶 v 前綴）
- **移除硬編碼**：清除所有 HTML 檔案中硬編碼的版本字串
  - help.html：移除 v2.9.10 硬編碼，改用 inline script 動態讀取版本
  - update-notification.html：移除 v2.9.9 硬編碼，由 JS 動態注入
  - update-notification.js：改善預設回退顯示，避免硬編碼舊版本
- **動態版本顯示**：所有對外顯示的版本號改為動態讀取 `chrome.runtime.getManifest().version`
  - 確保版本號始終與 manifest.json 保持同步
  - 降低未來版本更新時的維護成本

### ✨ 新功能

#### 內容質量評估系統

- **新增 `isContentGood` 函數**：智能評估擷取內容的質量，確保只保存高質量內容到 Notion
  - 實現多維度內容質量檢測（文本長度、連結密度、段落結構）
  - 自動過濾低質量或導航型頁面
  - 提升內容擷取準確性，減少雜訊內容
  - 新增 268 個單元測試覆蓋各種內容場景（[#68](https://github.com/cowcfj/save-to-notion/pull/68)）

#### 標註工具欄體驗優化

- **使用者可見性追蹤**：新增 `userVisibilityFlag` 標誌追蹤工具欄實際可見狀態
- **智能自動隱藏**：實現 5 秒無操作自動隱藏機制，減少視覺干擾
  - 用戶完成標註後工具欄自動收起
  - 懸停或互動時重置計時器，保持靈活性
  - 改善長時間閱讀時的視覺體驗
  - 修復工具欄顯示邏輯，確保狀態同步正確（[#69](https://github.com/cowcfj/save-to-notion/pull/69)）

### 🔧 代碼品質改進

#### DeepSource 問題修復（PR #67）

- **變數聲明優化**：修正 `handleSavePage` 函數中的重複變數聲明問題
- **錯誤診斷增強**：在 `content.js` 中新增 Readability 可用性檢查，提供更清晰的錯誤訊息
- **日誌系統統一**：將所有 `console.warn` 替換為 `Logger.warn`，確保日誌記錄一致性
- **manifest 權限優化**：調整 content_scripts 配置，改善腳本注入效率

#### 代碼重構

- **content.js 大幅重構**：優化內容擷取流程，提升程式碼可讀性和維護性（179 行變更）
- **使用模板字面量**：簡化測試中的內容字符串構建，提升測試代碼質量

### 🧪 測試覆蓋率提升

- **新增測試文件**：`tests/unit/content/isContentGood.test.js`（268 個測試用例）
- **測試場景覆蓋**：
  - 文本長度檢測（過短/正常/超長內容）
  - 連結密度評估（導航頁面/正常文章/連結農場）
  - 段落結構分析（單段落/多段落/空段落）
  - 邊界條件處理（空內容/特殊字符/極端數值）

### 📊 影響範圍

- **相容性**：完全向後兼容 v2.9.13 及更早版本
- **用戶體驗**：工具欄更智能，內容擷取更準確
- **代碼品質**：通過 DeepSource 靜態分析檢查
- **測試穩定性**：新增 268 個測試用例，100% 通過率

### 🔗 相關連結

- [完整變更比較](https://github.com/cowcfj/save-to-notion/compare/v2.9.13...v2.10.0)
- [PR #67 - DeepSource 修復](https://github.com/cowcfj/save-to-notion/pull/67)
- [PR #68 - 內容質量評估](https://github.com/cowcfj/save-to-notion/pull/68)
- [PR #69 - 工具欄可見性改進](https://github.com/cowcfj/save-to-notion/pull/69)

---

**版本建議**：次版本更新（Minor）v2.10.0
**理由**：

1. 新增功能（feat）：`isContentGood` 函數、工具欄自動隱藏機制
2. 無破壞性變更：所有改動均向後兼容
3. 遵循 Semantic Versioning 2.0.0 規範：新功能應提升次版本號
4. 根據 Conventional Commits：有 3 個 `feat:` 提交，應為次版本更新

---

## v2.9.13 - 2025-10-28

### 🔧 代碼品質改進

#### PR64 DeepSource 修復

- **正則表達式優化**：為多個正則表達式添加 `u` (Unicode) 旗標，改善 Unicode 字符處理
  - 影響文件：`lib/Readability.js`、`scripts/background.js`、`scripts/content.js`
  - 提升多語言環境支持，確保正確處理各種語言字符
  - 符合現代 JavaScript 最佳實踐和 DeepSource 代碼質量標準

#### 正則表達式 Linting 完成

- **代碼規範統一**：完成項目範圍內的正則表達式 linting 工作
  - 修正所有 ESLint regexp 插件警告
  - 統一正則表達式編寫風格
  - 提升代碼可讀性和維護性

### 🧪 測試系統完善

#### E2E 測試覆蓋率改進

- **測試基礎設施強化**：完善端到端測試系統
  - 驗證 E2E 測試覆蓋率收集機制
  - 改進測試穩定性和可靠性
  - 為未來的自動化測試奠定基礎

### 📊 影響範圍

- **無功能變更**：本版本專注於代碼品質提升，不影響用戶可見功能
- **向後兼容**：完全兼容 v2.9.12 及更早版本
- **技術債務清理**：減少技術債務，提升長期可維護性

### 🧹 維護

- 同步更新版本號：`manifest.json`、`package.json`、`README.md` → v2.9.13

---

## v2.9.12 - 2025-10-26

### 🐛 Bug 修復

- **Logger 系統修復**：修正 Logger 引用和可用性檢查，確保在全局範圍內正確使用和初始化統計資訊
- **圖片 URL 驗證優化**：更新 `isValidImageUrl` 函數使用正則表達式檢查 HTTP/HTTPS 協議，並實現緩存驗證結果以提升性能
- **按鈕顯示邏輯修復**：改善打開 Notion 頁面的按鈕顯示邏輯，添加更好的錯誤處理和用戶體驗
- **Readability 解析器初始化**：修復 Readability 解析器初始化時的變數設置問題，避免未定義錯誤
- **Notion 兼容性檢查**：更新 Notion 兼容圖片 URL 的檢查邏輯，改善內容解析流程

### 🔧 代碼品質

- **日誌系統統一**：將所有 `console` 日誌記錄替換為統一的 Logger 系統管理
- **代碼清理**：移除多餘空行，簡化函數定義，提升代碼可讀性
- **錯誤處理增強**：改善異步操作的錯誤處理，使用 async/await 模式
- **函數重命名**：重命名緩存圖片 URL 驗證函數以提高可讀性

### 🧹 維護

- 同步更新版本號：`manifest.json`、`package.json` → v2.9.12

## v2.9.11 - 2025-10-24

### ✨ 新功能

- 設置頁新增「斷開連接」按鈕：一鍵清除 Notion API Key 與資料來源（Data Source）設定，立即刷新授權狀態顯示。

### 🧪 測試

- 新增 `tests/unit/options.test.js`：覆蓋斷開連接流程、錯誤處理、授權狀態更新（3 項測試通過）。
- 新增 `tests/helpers/options.testable.js`：封裝測試輔助方法，簡化授權狀態檢查與資料清理流程。

### 🔧 代碼品質

- 移除無需 `await` 的 `async` 標記以消除 ESLint 警告（`async function without any await expressions`）。
- 將布林轉換由 `!!value` 調整為 `Boolean(value)`，提升可讀性與一致性。

### 🧹 維護

- 同步更新版本號：`manifest.json`、`package.json` → v2.9.11。

## v2.9.10 - 2025-10-23

### 🔧 維護

- 同步更新版本號：`manifest.json`、`package.json`、`package-lock.json` → v2.9.10。
- 同步更新文檔版本資訊：`Agents.md`、`CHANGELOG.md`。

> 本次為版本號一致性維護，無功能變更。

## v2.9.9 - 2025-10-22

### 🔧 維護

- 同步更新版本號：`manifest.json`、`package.json`、`package-lock.json` → v2.9.9。
- 同步更新文檔版本資訊：`Agents.md`、`CHANGELOG.md`。

> 本次為版本號一致性維護，無功能變更。

## v2.9.8 - 2025-10-21

### 🐛 Bug 修復

- **空標註資料膨脹**：
  - 背景服務僅在 HTTP(S) 網址且已有標註時才注入高亮腳本，避免為每個分頁建立空 `highlights_*` 紀錄。
  - `highlighter-v2` 在無標註資料時跳過初始化，杜絕自動寫入空陣列。
  - 選項頁偵測空標註並提供清理建議，能快速釋出儲存空間。
- **擴充程序頁面穩定性**：過濾 `chrome-extension://` 等內部網址，解決 Options 頁面注入失敗錯誤訊息。

### 🛠️ 工程改進

- 將除錯輸出統一導向 `Logger.debug`，清除殘留 `console.log`。
- 移除不必要的 `async` 標記並初始化統計變數，修正 DeepSource 警示。
- 調整單元測試 mock 寫法，確保 StorageUtil 行為與實際邏輯一致。

### ✅ 測試

- `npm test -- --watch=false`

---

## v2.9.7 - 2025-10-19

### 🐛 Bug 修復

- **Legacy 標註遷移權限錯誤**：在背景服務 worker 偵測非 HTTP(S) 網址（如 `chrome-extension://`、`chrome://`）時，將跳過舊版標註遷移流程，避免觸發 Chromium 權限限制導致的錯誤回報。
- **日誌一致性**：改用 `Logger.debug` 取代直接僅用 `console.log` 的除錯訊息，統一日誌輸出渠道。
- **程式碼可讀性**：移除無需 `await` 的 `async` 標記並調整內部變數命名，避免遮蔽外層作用域並符合靜態分析規範。

### 🧪 測試

- `npm test -- --runTestsByPath tests/unit/background/tab-listeners.test.js`
- `npm test`

## v2.9.6 - 2025-10-18

### 🎯 用戶體驗改進

- **Markdown 圖片自動渲染**：在內容擷取階段將 Markdown 圖片語法轉換為 Notion `image` 區塊，保留段落文字並僅允許 http/https 來源，避免圖片以純文字 URL 呈現。

### 🧪 測試

- `npm test -- tests/unit/htmlToNotionConverter.wrapper.test.js`
- `npm test`

## v2.9.5 - 2025-10-17

### ✨ 新功能

- **標註工具欄最小化功能**：解決工具欄遮蓋網頁內容的問題
  - 新增最小化按鈕（－），可將工具欄收縮為小圖標
  - 最小化後顯示 40x40px 圓形圖標（📝），點擊可重新展開
  - 保持原有關閉按鈕（✕）功能不變
  - 支援三種狀態：展開、最小化、隱藏
  - 包含完整的錯誤處理和調試日誌

### 🎯 用戶體驗改進

- **減少視覺干擾**：用戶可自由選擇工具欄顯示方式
- **保持功能完整**：最小化狀態下所有標註功能保持可用
- **直觀操作**：簡單點擊即可切換工具欄狀態

### 🔧 技術實現

- 新增狀態管理系統（展開/最小化/隱藏）
- 實現平滑的狀態切換動畫
- 完善的 DOM 元素檢查和錯誤處理
- 統一的日誌記錄格式

### 📦 版本更新

- 更新 manifest.json 版本號到 v2.9.5
- 更新 package.json 版本號到 v2.9.5
- 同步更新測試文件中的版本號引用

---

## v2.9.4 - 2025-10-16

### ♻️ 代碼重構

- **移除冗餘功能**：移除「清理空白頁面記錄」功能
  - 分析顯示每筆 `saved_` 記錄僅佔 ~250-450 bytes
  - 即使 1000 個頁面也僅佔用 250-450 KB（< 10% of 5 MB 限制）
  - `saved_` 記錄為核心功能必需（顯示「已保存」狀態）
  - 維護成本高但使用者價值低
- **保留功能**：「清理已刪除頁面的標註數據」功能正常運作

### 📊 影響

- **代碼簡化**：移除約 74 行代碼
- **測試狀態**：✅ 所有 21 個測試套件通過
- **覆蓋率**：✅ 保持穩定
- **用戶體驗**：簡化數據管理界面，移除混淆選項

---

## v2.9.3 - 2025-10-16

### 🔧 CI/Jest 穩定化

- 覆蓋率工作流精簡：`coverage.yml` 僅於主線 push、手動與排程觸發，避免與 PR 測試重複；啟用 OIDC 上傳 Codecov。
- Jest 調整：忽略 `tests/e2e/`，並暫不將注入型腳本（`scripts/utils/htmlToNotionConverter.js`、`scripts/utils/pageComplexityDetector.js`）計入覆蓋，改以 testable 版本覆蓋，讓覆蓋率訊號更準確。

### 🧪 測試增強與可測封裝

- 新增 testable 封裝：
  - `tests/helpers/pageComplexityDetector.testable.js`（detect/select/report/log）
  - `tests/helpers/htmlToNotionConverter.testable.js`（`convertMarkdownToNotionBlocks`、`isValidAbsoluteUrl`）
  - `tests/helpers/content-extraction.testable.js` 支援傳入 `document` 以便測試
- 新增與擴充單元/整合測試：
  - `tests/unit/pageComplexityDetector.wrapper.test.js`（技術文檔 vs 新聞頁面、分析報告、日誌）
  - `tests/unit/htmlToNotionConverter.wrapper.test.js`（多級標題、編號列表、未閉合代碼塊、URL 邊界）
  - `tests/unit/content-extraction.wrapper.test.js`（內容質量、高連結密度拒絕、Drupal/WordPress/Article/通用最大內容塊）

### 📌 備註

- 僅影響測試與 CI 配置，無運行時邏輯變更。

## v2.9.2 - 2025-10-14

### 🐛 Bug 修復

- **AttributeExtractor 修復**：修復 `isLazyLoadAttribute` 方法的誤判問題，避免將普通屬性（如 `data-testid`）錯誤識別為懶加載屬性
- **測試穩定性提升**：修復多個測試文件中的實現問題，提升整體測試穩定性

### 🧪 測試覆蓋率提升

- **測試覆蓋率達到 34.89%**：相比 2.9.1 版本提升 +3.48%（從 31.41% 提升）
- **新增測試文件**：
  - `tests/unit/imageExtraction/AttributeExtractor.test.js` - 圖片屬性提取器測試（95% 覆蓋率）
  - `tests/unit/utils.test.js` - 工具函數測試（74% 覆蓋率）
  - `tests/unit/seamless-migration.test.js` - 無痛遷移測試（76% 覆蓋率）
- **測試基礎設施完善**：更新 Jest 配置，調整覆蓋率門檻以反映當前進展

---

## v2.9.1 - 2025-10-13

### 🐛 Bug 修復

- **PerformanceOptimizer 測試穩定性提升**：增強 `_validateCachedElements` 的錯誤處理以支持 JSDOM 測試環境
- **DOM 驗證修復**：修復 PerformanceOptimizer 測試中的 DOM 驗證錯誤，確保測試在無瀏覽器環境下也能正確運行

### 🧪 測試覆蓋率提升

- **測試覆蓋率達到 31.41%**：相比 2.9.0 版本提升 +8.4%（從 23.01% 提升）
- **測試穩定性改進**：所有性能優化相關測試現在都能在 CI 環境中穩定通過

### 📚 文檔與代碼質量改進

- **README.md 更新**：更新功能展示和設置說明，移除過時的項目結構引用
- **文檔結構整理**：整理項目文檔結構，提升可讀性和維護性

---

## v2.9.0 - 2025-10-09

### 🚀 重大功能增強

#### 全新性能優化系統

- **DOM 查詢緩存**：實施 LRU 緩存策略，重複查詢性能提升 20-50%
- **批處理系統**：圖片和 DOM 操作批量化處理，提升響應性和用戶體驗
- **智能預加載**：關鍵選擇器預加載，減少首次查詢延遲
- **URL 驗證緩存**：避免重複驗證相同圖片 URL，提升圖片處理速度
- **性能監控**：實時收集和顯示性能統計，包括緩存命中率、查詢時間等

#### 技術架構改進

- **PerformanceOptimizer 類**：新增專門的性能優化組件
- **緩存策略**：實施多層緩存機制，包括 DOM 查詢緩存和 URL 驗證緩存
- **批處理隊列**：智能調度系統，16ms 延遲的批處理機制
- **錯誤處理增強**：統一的錯誤處理和重試機制
- **模組化設計**：新增 `scripts/performance/`、`scripts/errorHandling/`、`scripts/imageExtraction/` 模組

#### 測試覆蓋提升

- **新增 13 個性能測試**：全面覆蓋性能優化功能
- **測試通過率**：821/821 個測試 100% 通過
- **手動測試工具**：新增 `tests/manual/performance-test.html` 性能測試頁面
- **測試報告**：詳細的性能優化測試報告和基準測試

### 🔧 代碼質量改進

- **函數分解**：大型函數拆分為更小、更專注的函數
- **模組化重構**：圖片提取邏輯模組化，提升可維護性
- **錯誤處理標準化**：統一的錯誤處理模式和日誌記錄
- **性能監控**：內建性能統計和監控功能

### 📊 性能提升數據

- **DOM 查詢**：重複查詢性能提升 20-50%
- **圖片處理**：批處理機制提升響應性
- **內存使用**：智能緩存管理，避免內存洩漏
- **用戶體驗**：整體響應速度和流暢度顯著提升

## [Unreleased]

### 增強

- 統一應用可選鏈結（?.、?.()、?.[]）優化空值判斷，提升代碼可讀性與一致性
- 擴展圖片擷取能力：支持 srcset 智能解析（優先最大寬度）、更多懶加載屬性、背景圖回退、noscript 回退
- 改善錯誤處理：替換空 catch 塊為有意義的錯誤日誌，提升代碼質量
- 提升標註工具欄韌性：加入 MutationObserver 自動恢復（工具欄節點被移除時自動重新掛載）、在 show() 時保險重綁 Ctrl/Cmd+點擊刪除監聽器，並保持關鍵樣式與 z-index 斷言，以避免長頁與多次開關造成的「工具欄失聯/被覆蓋」。(模組：highlighter-v2，PR #11)
- Markdown 圖片支援：在內容擷取階段將 Markdown 圖片語法轉換為 Notion `image` 區塊，保留段落文字並僅允許 http/https 來源；新增對應單元測試覆蓋圖片轉換與 URL 驗證行為。（模組：htmlToNotionConverter）

## v2.8.2 - 2025-10-08

### 修復

- 強化標註工具欄顯示穩定性：在長內容頁面多次標註/同步並反覆開關後，工具欄可能無法再顯示。現已在顯示時自動重新掛載節點、重申關鍵樣式，並將 z-index 提升至 2147483647，避免被覆蓋。（模組：highlighter-v2）

## v2.8.1

- 對齊版本資訊：manifest.json 與 package.json → 2.8.1
- CI 小幅調整：升級 Codecov Action 至 v4、引入 `test:ci`，並在 workflow 中使用
- 覆蓋率門檻：Codecov project 目標由 20% 提升至 20.5%（保留 1% 容忍）
- 文檔：完善 PR 工作流程指南（internal/guides/PR_WORKFLOW.md），整合詳細的 PR 寫作規範、檢查清單和 FAQ
