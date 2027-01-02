# Changelog

## [0.13.0](https://github.com/teeviapp/teevi-ts/compare/0.12.0...0.13.0) (2027-01-02)


### ⚠ BREAKING CHANGES

* **vite:** upgrade Vite peer dependency to v8
* **auth:** Replaces TeeviAuthExtension flat login/logout hooks, TeeviSession token/user/metadata fields, Teevi.getSession/setSession/clearSession runtime methods, and Vite plugin credentials config with namespaced auth handlers (signInWithCredentials, signInWithOAuth, refreshSession, signOut), Keychain-separated secrets + public account in TeeviSession, optional Teevi.auth runtime (getSession, refreshSession, invalidateSession), and manifest auth config with credentials and OAuth methods.

### Features

* **auth:** redesign authentication API for credentials and OAuth ([b235edd](https://github.com/teeviapp/teevi-ts/commit/b235edd05f0fcaae1a429a92566c9aa90be1219f))
* **core:** add @teeviapp/core/sandbox types for strict sandbox type-checking ([145cce3](https://github.com/teeviapp/teevi-ts/commit/145cce3c8e9a9a321db63667c4b36ebff1bcf711))
* **core:** add Teevi.storage and Teevi.cache runtime types and docs ([7be9ae6](https://github.com/teeviapp/teevi-ts/commit/7be9ae637e9f41694c9f2aa05546e58ff2619cee))
* **core:** bundle markdown documentation inside @teeviapp/core package ([11ddfb7](https://github.com/teeviapp/teevi-ts/commit/11ddfb741f01b67a9d8027744f7687fe4adc85c1))
* **create-extension:** modernize CLI with Clack, full auth, inputs, and non-interactive mode ([cdc1d30](https://github.com/teeviapp/teevi-ts/commit/cdc1d30e2f43484bc4bb6d19558d33433892915c))
* **create-extension:** run typecheck in template build and add preview script ([4e33b44](https://github.com/teeviapp/teevi-ts/commit/4e33b44e3f4834bf966a837f6615173c1eb3e602))
* **vite:** upgrade Vite peer dependency to v8 ([74f4baa](https://github.com/teeviapp/teevi-ts/commit/74f4baade9cb6b782e41cce2659ae65b7adcf1e1))

## [0.12.0](https://github.com/teeviapp/teevi-ts/compare/0.11.0...0.12.0) (2026-12-30)


### Features

* **auth:** add session and auth extension capability ([210ce95](https://github.com/teeviapp/teevi-ts/commit/210ce95e1ae664604c2cb3123e01f9b23e059fb8))
* **ci:** add ESLint, Husky hooks, Turborepo caching, set-version script, and tag-based auto-release workflow ([bb54d78](https://github.com/teeviapp/teevi-ts/commit/bb54d788254fd3aafabb9d193867f5bb07595a42))
* **core:** add multi-language show fields and video asset variant metadata ([62110cd](https://github.com/teeviapp/teevi-ts/commit/62110cd211c5cf44ec81049c16fcff0cc0d35ff2))


### Bug Fixes

* **ci:** stubs.json prettier check ([7fcfb8f](https://github.com/teeviapp/teevi-ts/commit/7fcfb8fa8b19c16723d266d585000c6216a48851))
