# AI Agent and Code Generation Guidelines

Compact, deterministic specification for LLMs and coding agents generating TypeScript extensions against `@teeviapp/core` and `@teeviapp/vite`. Read `node_modules/@teeviapp/core/dist/index.d.ts` for exact type definitions and JSDoc.

## Mandatory Invariants

1. **Type-only core package**: `@teeviapp/core` exports only TypeScript types (`export type *`). Always use `import type { ... } from "@teeviapp/core"`. Never generate value imports from `@teeviapp/core`.
2. **Vite plugin exports**: `@teeviapp/vite` exports `export default function teeviPlugin(config: TeeviPluginConfig): Plugin` and named configuration types (`TeeviPluginConfig`, `TeeviAuthConfig`, `TeeviAuthMethod`, `TeeviAuthField`, `TeeviAuthFieldType`, `TeeviExtensionCapability`, `TeeviExtensionInput`).
3. **Single default export in entry point**: Export the extension object via `export default { ... } satisfies <ExtensionType>`. Never add named exports to `src/index.ts` (Rollup changes IIFE exposure from `teevi.<method>` to `teevi.default.<method>`).
4. **Global `Teevi` runtime object**: Access `Teevi.language`, `Teevi.userAgent`, `Teevi.getInputValueById(id)`, `Teevi.storage`, `Teevi.cache`, and `Teevi.auth` as globals inside method bodies — never at top-level module scope and never via `import { Teevi }`. Guard optional namespaces (`Teevi.storage?.get(...)`, `Teevi.cache?.get(...)`, `Teevi.auth?.getSession()`). Do not call `Teevi.auth` inside `auth.*` lifecycle hooks (`refreshSession`, `signOut`).
5. **Auth capability requires `auth` config**: If `vite.config.ts` includes `"auth"` in `capabilities`, `auth` (`required` + non-empty `methods`) MUST be provided; conversely, `auth` cannot be configured without `"auth"` in `capabilities`. Otherwise the plugin throws synchronously.
6. **Inherited metadata methods**: Both `TeeviVideoExtension` and `TeeviFeedExtension` extend `TeeviMetadataExtension`. Always implement `fetchShowsByQuery`, `fetchShow`, and `fetchEpisodes` alongside their own methods.
7. **Exact unit and date formats**:
   - `TeeviShow.releaseDate`: `"yyyy-MM-dd"` (e.g., `"2025-03-14"`).
   - `TeeviLiveProgram.startDate` / `TeeviLiveProgram.endDate`: UTC `"YYYY-MM-DDThh:mm:ssZ"` (e.g., `"2026-12-30T20:00:00Z"`).
   - `TeeviShow.duration` / `TeeviShowEpisode.duration`: integer **seconds**.
   - `TeeviSession.expiresAt`: **epoch milliseconds** (`Date.now() + expiresInSeconds * 1000`).
   - Language codes (`language`, `languages`, `hardsubLanguage`): ISO 639-1 (e.g., `"en"`, `"it"`, `"ja"`).
   - `Teevi.language`: BCP 47 tag (may be `undefined`).
8. **Video asset grouping tuple**: `TeeviVideoAsset[]` entries are grouped by `(language, hardsubLanguage, label)` (trimmed, case-insensitive). Same tuple + different `server`/`url` = fallback mirrors tried in array order; different tuple = separate selectable versions. Omit `hardsubLanguage` for soft/embedded subtitles.
9. **Sandbox `fetch` and runtime contract**: Pass a valid `string` or `URL` instance and plain options `{ method?, body?, headers?, cache? }`. Response objects expose only `url`, `ok`, `status`, `statusText`, `headers` (`get`, `has`, `keys`, `values`), async `json()`, and async `text()`. Both `URL` and `URLSearchParams` are available (without `entries()`, `forEach()`, `for...of`, `URL.parse`, or `URL.canParse`). Treat every call as isolated (no module-level state persistence; use optional `Teevi.storage` / `Teevi.cache` for non-secret data) and prefer throwing `Error` instances. Never use `localStorage`, `sessionStorage`, `setTimeout`, `setInterval`, `atob`, `btoa`, `TextEncoder`, `TextDecoder`, `crypto`, `Request`, `Response`, `Headers`, `FormData`, `AbortController`, Node.js built-ins, DOM APIs, or `eval`.
10. **Strict compiler compatibility**: Generated code must compile under `target: "ES2023"`, `lib: ["ES2023"]`, `types: ["@teeviapp/core/sandbox"]`, `strict: true`, `noEmit: true`, `isolatedModules: true`, and `verbatimModuleSyntax: true` with zero implicit `any` and unused parameters prefixed with `_`.

## Capability to Interface Mapping

| Capability (`vite.config.ts`) | TypeScript Interface (`@teeviapp/core`) | Inherits                 | Required Methods                                                                                                                                                                                                          | Optional Methods                                                                                          | Extra `vite.config.ts` Requirement                                        |
| :---------------------------- | :-------------------------------------- | :----------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------ |
| `"metadata"`                  | `TeeviMetadataExtension`                | —                        | `fetchShowsByQuery(query: string): Promise<TeeviShowEntry[]>`, `fetchShow(showId: string): Promise<TeeviShow>`, `fetchEpisodes(showId: string, season: number): Promise<TeeviShowEpisode[]>`                              | —                                                                                                         | None                                                                      |
| `"video"`                     | `TeeviVideoExtension`                   | `TeeviMetadataExtension` | All `TeeviMetadataExtension` methods + `fetchVideoAssets(mediaId: string): Promise<TeeviVideoAsset[]>`                                                                                                                    | —                                                                                                         | Include `"metadata"` and `"video"` in `capabilities`                      |
| `"feed"`                      | `TeeviFeedExtension`                    | `TeeviMetadataExtension` | All `TeeviMetadataExtension` methods + `fetchFeedCollections(): Promise<TeeviFeedCollection[]>`, `fetchTrendingShows(): Promise<TeeviShow[]>`                                                                             | —                                                                                                         | Include `"metadata"` and `"feed"` in `capabilities`                       |
| `"live"`                      | `TeeviLiveExtension`                    | —                        | `fetchLiveChannels(): Promise<TeeviLiveChannel[]>`, `fetchChannelPrograms(startDate?: string, endDate?: string): Promise<TeeviLiveProgram[]>`, `fetchLiveVideoAsset(channelId: string): Promise<TeeviVideoAsset \| null>` | —                                                                                                         | Include `"live"` in `capabilities`                                        |
| `"auth"`                      | `TeeviAuthExtension`                    | —                        | `auth.signInWithCredentials` and/or `auth.signInWithOAuth` (returning `Promise<TeeviAuthResult>`)                                                                                                                         | `auth.refreshSession?(session): Promise<TeeviAuthRefreshResult>`, `auth.signOut?(session): Promise<void>` | Valid `auth: TeeviAuthConfig` (`required` + non-empty `methods`) required |

## Anti-Patterns (What NOT to Do)

| Wrong Pattern                                                        | Correct Pattern                                                                            | Reason                                                                                                 |
| :------------------------------------------------------------------- | :----------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------- |
| `import { TeeviVideoExtension } from "@teeviapp/core"`               | `import type { TeeviVideoExtension } from "@teeviapp/core"`                                | `@teeviapp/core` uses `export type *`; breaks under `verbatimModuleSyntax: true`.                      |
| `import { Teevi } from "@teeviapp/core"`                             | Access global `Teevi` directly inside methods                                              | `Teevi` is injected globally by the runtime and declared via `declare global`.                         |
| `export const helper = () => {}; export default { ... }`             | Keep helpers non-exported; only `export default { ... }`                                   | Mixed exports change Rollup IIFE output from `teevi.<method>` to `teevi.default.<method>`.             |
| `satisfies TeeviVideoExtension` with only `fetchVideoAssets`         | Implement `fetchShowsByQuery`, `fetchShow`, `fetchEpisodes`, and `fetchVideoAssets`        | `TeeviVideoExtension` extends `TeeviMetadataExtension`.                                                |
| `category: "popular"` in `TeeviFeedCollection`                       | `category: "hot"`                                                                          | `"popular"` is not in `TeeviFeedCategory` (`"new" \| "hot" \| "recommended" \| "movies" \| "series"`). |
| `duration: 95` (minutes) or `5700000` (ms)                           | `duration: 5700` (seconds)                                                                 | Show and episode durations are strictly in seconds.                                                    |
| `expiresAt: Math.floor(Date.now() / 1000) + 3600`                    | `expiresAt: Date.now() + 3600 * 1000`                                                      | `TeeviSession.expiresAt` is strictly in epoch milliseconds.                                            |
| `releaseDate: "2025-03-14T00:00:00Z"`                                | `releaseDate: "2025-03-14"`                                                                | `TeeviShow.releaseDate` requires `yyyy-MM-dd`.                                                         |
| `startDate: "2026-12-30T20:00:00+01:00"`                             | `startDate: "2026-12-30T19:00:00Z"`                                                        | `TeeviLiveProgram` timestamps require UTC `YYYY-MM-DDThh:mm:ssZ`.                                      |
| `hardsubLanguage: "en"` for HLS soft subtitles                       | Omit `hardsubLanguage`                                                                     | `hardsubLanguage` is strictly for burned-in hardcoded subtitles.                                       |
| Using `server: "Italian Dub"` to separate languages                  | Use `language: "it"` (and `label` for editions)                                            | Same `(language, hardsubLanguage, label)` groups items as fallback mirrors regardless of `server`.     |
| Throwing in `fetchLiveVideoAsset` when offline                       | `return null`                                                                              | Offline channels must return `null`.                                                                   |
| `teevi({ name: "App", capabilities: ["auth"] })`                     | Provide valid `auth: { required, methods: [...] }`                                         | Plugin throws synchronously when `"auth"` is enabled without `auth` config.                            |
| `response.blob()` / `arrayBuffer()` / `new Headers()`                | Use `url`, `ok`, `status`, `statusText`, `headers.get/has/keys/values`, `json()`, `text()` | Only those response properties and read-only header methods are exposed.                               |
| `throw "Not found"`                                                  | `throw new Error("Not found")`                                                             | Preserves error names and stack traces.                                                                |
| Caching data across calls in module vars or `localStorage`           | Use `Teevi.cache` (optional `ttlSeconds`) or `Teevi.storage`                               | Module-level state does not persist across calls and `localStorage` is unavailable.                    |
| `setTimeout`, `atob`, `btoa`, `TextEncoder`, `crypto`                | Pure ES2023 JavaScript (iOS 18+) or sandbox-provided APIs only                             | These globals are unavailable in the sandbox.                                                          |
| `const token = Teevi.getInputValueById("token")` at top level        | Call `Teevi.getInputValueById("token")` inside methods                                     | Inputs are injected per execution before calling the target method.                                    |
| `Teevi.storage.set("token", jwt)` / `Teevi.cache.set("key", secret)` | Return `TeeviSession` (`secrets`) from `auth.signInWith*` / `auth.refreshSession`          | Neither `storage` nor `cache` is encrypted Keychain storage.                                           |

## Canonical Skeleton

Combine capability interfaces with `&` and validate the single default export with `satisfies` (see [Extensions API Reference](./extensions-api.md) for per-capability examples):

```typescript
import type { TeeviAuthExtension, TeeviVideoExtension } from "@teeviapp/core"

type Secrets = { accessToken: string; refreshToken: string }

async function fetchJson<T>(url: string): Promise<T> {
  let session = await Teevi.auth?.getSession<Secrets>()
  if (!session) throw new Error("Please sign in.")
  let res = await fetch(url, {
    headers: { Authorization: `Bearer ${session.secrets.accessToken}` },
  })
  if (res.status === 401) {
    session = await Teevi.auth?.refreshSession<Secrets>()
    if (!session) throw new Error("Session expired.")
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${session.secrets.accessToken}` },
    })
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`)
  return (await res.json()) as T
}

export default {
  auth: {
    signInWithCredentials: async (credentials) => {
      // Return { status: "authenticated", session } or { status: "rejected", message }
      throw new Error(`Not implemented for ${credentials.username}`)
    },
  },
  fetchShowsByQuery: (query) =>
    fetchJson(`https://api.example.com/search?q=${encodeURIComponent(query)}`),
  fetchShow: (showId) =>
    fetchJson(`https://api.example.com/shows/${encodeURIComponent(showId)}`),
  fetchEpisodes: (showId, season) =>
    fetchJson(
      `https://api.example.com/shows/${encodeURIComponent(showId)}/seasons/${season}`
    ),
  fetchVideoAssets: (mediaId) =>
    fetchJson(
      `https://api.example.com/media/${encodeURIComponent(mediaId)}/assets`
    ),
} satisfies TeeviVideoExtension & TeeviAuthExtension<Secrets>
```
