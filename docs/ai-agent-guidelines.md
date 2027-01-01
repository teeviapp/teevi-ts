# AI Agent and Code Generation Guidelines

This document is a compact, deterministic specification for LLMs, coding agents, and RAG pipelines generating TypeScript code against `teevi-ts` (`@teeviapp/core` `0.11.0`, `@teeviapp/vite` `0.11.0`).

## Mandatory Invariants

1. **Type-only core package**: `@teeviapp/core` exports only TypeScript types (`export type *`). Always use `import type { ... } from "@teeviapp/core"`. Never generate value imports from `@teeviapp/core`.
2. **Vite plugin exports**: `@teeviapp/vite` exports `export default function teeviPlugin(config: TeeviPluginConfig): Plugin` and named configuration types (`TeeviPluginConfig`, `TeeviAuthConfig`, `TeeviAuthMethod`, `TeeviAuthField`, `TeeviAuthFieldType`, `TeeviExtensionCapability`, `TeeviExtensionInput`).
3. **Single default export in entry point**: Export the extension object via `export default { ... } satisfies <ExtensionType>`. Never add named exports to `src/index.ts` (Rollup changes IIFE exposure from `teevi.<method>` to `teevi.default.<method>`).
4. **Global `Teevi` runtime object**: Access `Teevi.language`, `Teevi.userAgent`, `Teevi.getInputValueById(id)`, `Teevi.storage`, `Teevi.cache`, and `Teevi.auth` as globals inside method bodies — never at top-level module scope and never via `import { Teevi }`. Guard optional runtime namespaces (`Teevi.storage?.get(...)`, `Teevi.cache?.get(...)`, `Teevi.auth?.getSession()`). Do not call `Teevi.auth` inside `auth.*` lifecycle hooks (`refreshSession`, `signOut`).
5. **Auth capability requires `auth` config**: If `vite.config.ts` includes `"auth"` in `capabilities`, `auth` (`required` + non-empty `methods`) MUST be provided; conversely, `auth` cannot be configured without `"auth"` in `capabilities`. Otherwise the plugin throws synchronously at config load time.
6. **Inherited metadata methods**: Both `TeeviVideoExtension` and `TeeviFeedExtension` extend `TeeviMetadataExtension`. Always implement `fetchShowsByQuery`, `fetchShow`, and `fetchEpisodes` alongside their own methods.
7. **Exact unit and date formats**:
   - `TeeviShow.releaseDate`: `"yyyy-MM-dd"` (e.g., `"2025-03-14"`).
   - `TeeviLiveProgram.startDate` / `TeeviLiveProgram.endDate`: UTC `"YYYY-MM-DDThh:mm:ssZ"` (e.g., `"2026-12-30T20:00:00Z"`).
   - `TeeviShow.duration` / `TeeviShowEpisode.duration`: integer **seconds**.
   - `TeeviSession.expiresAt`: **epoch milliseconds** (`Date.now() + expiresInSeconds * 1000`).
   - Language codes (`language`, `languages`, `hardsubLanguage`): ISO 639-1 (e.g., `"en"`, `"it"`, `"ja"`).
   - `Teevi.language`: BCP 47 tag (may be `undefined`).
8. **Video asset grouping tuple**: `TeeviVideoAsset[]` entries are grouped by `(language, hardsubLanguage, label)` (trimmed, case-insensitive). Same tuple + different `server`/`url` = fallback mirrors tried in array order; different tuple = separate selectable versions. Omit `hardsubLanguage` for soft/embedded subtitles.
9. **Sandbox `fetch` and runtime contract**: Pass a valid `string` or `URL` instance and plain options `{ method?, body?, headers?, cache? }` (standard `"force-cache"` is supported). Response objects expose `url`, `ok` (`200`–`299`), `status`, `statusText`, `headers` (`get`, `has`, `keys`, `values`), async `json()`, and async `text()`. Both `URL` and `URLSearchParams` are available. Treat every extension method call as an isolated JS execution (do not rely on module-level state persisting across calls; when provided by the host, use optional `Teevi.storage` for durable state and `Teevi.cache` for volatile in-memory cached data with optional TTL) and settle async work within the host timeout. Prefer throwing `Error` instances to preserve error names and stack traces. Never use `localStorage`, `sessionStorage`, `setTimeout`, `setInterval`, `atob`, `btoa`, `TextEncoder`, `TextDecoder`, `crypto`, `Request`, `Response`, `Headers`, `FormData`, `AbortController`, Node.js built-ins, DOM APIs, or `eval`.
10. **Strict compiler compatibility**: Generated code must compile under `strict: true` and `verbatimModuleSyntax: true` with zero implicit `any` and zero unused parameters (prefix intentionally unused parameters with `_`).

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
| `setTimeout`, `atob`, `btoa`, `TextEncoder`, `crypto`                | Pure ES2020 JavaScript or sandbox-provided APIs only                                       | These globals are unavailable in the sandbox.                                                          |
| `const token = Teevi.getInputValueById("token")` at top level        | Call `Teevi.getInputValueById("token")` inside methods                                     | Inputs are injected per execution before calling the target method.                                    |
| `Teevi.storage.set("token", jwt)` / `Teevi.cache.set("key", secret)` | Return `TeeviSession` (`secrets`) from `auth.signInWith*` / `auth.refreshSession`          | Neither `storage` nor `cache` is encrypted Keychain storage.                                           |

## Canonical Templates

All templates below compile with `strict: true` and `verbatimModuleSyntax: true`.

### Metadata and Video Extension

`vite.config.ts`:

```typescript
import { defineConfig } from "vite"
import teevi from "@teeviapp/vite"

export default defineConfig({
  plugins: [
    teevi({
      name: "Catalog Video Extension",
      capabilities: ["metadata", "video"],
    }),
  ],
})
```

`src/index.ts`:

```typescript
import type {
  TeeviShow,
  TeeviShowEntry,
  TeeviShowEpisode,
  TeeviVideoAsset,
  TeeviVideoExtension,
} from "@teeviapp/core"

const API_BASE = "https://api.example.com"

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { "Accept-Language": Teevi.language ?? "en" },
  })
  if (!response.ok) {
    throw new Error(`Request failed (${response.status}): ${url}`)
  }
  return (await response.json()) as T
}

export default {
  fetchShowsByQuery: async (query: string): Promise<TeeviShowEntry[]> => {
    const trimmed = query.trim()
    if (trimmed.length === 0) {
      return []
    }
    return fetchJson<TeeviShowEntry[]>(
      `${API_BASE}/search?q=${encodeURIComponent(trimmed)}`
    )
  },

  fetchShow: async (showId: string): Promise<TeeviShow> => {
    return fetchJson<TeeviShow>(
      `${API_BASE}/shows/${encodeURIComponent(showId)}`
    )
  },

  fetchEpisodes: async (
    showId: string,
    season: number
  ): Promise<TeeviShowEpisode[]> => {
    return fetchJson<TeeviShowEpisode[]>(
      `${API_BASE}/shows/${encodeURIComponent(showId)}/seasons/${season}`
    )
  },

  fetchVideoAssets: async (mediaId: string): Promise<TeeviVideoAsset[]> => {
    return fetchJson<TeeviVideoAsset[]>(
      `${API_BASE}/media/${encodeURIComponent(mediaId)}/assets`
    )
  },
} satisfies TeeviVideoExtension
```

### Feed Extension

`vite.config.ts`:

```typescript
import { defineConfig } from "vite"
import teevi from "@teeviapp/vite"

export default defineConfig({
  plugins: [
    teevi({
      name: "Catalog Feed Extension",
      capabilities: ["metadata", "feed"],
    }),
  ],
})
```

`src/index.ts`:

```typescript
import type {
  TeeviFeedCollection,
  TeeviFeedExtension,
  TeeviShow,
  TeeviShowEntry,
  TeeviShowEpisode,
} from "@teeviapp/core"

const API_BASE = "https://api.example.com"

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Request failed (${response.status}): ${url}`)
  }
  return (await response.json()) as T
}

export default {
  fetchShowsByQuery: async (query: string): Promise<TeeviShowEntry[]> => {
    return fetchJson<TeeviShowEntry[]>(
      `${API_BASE}/search?q=${encodeURIComponent(query)}`
    )
  },

  fetchShow: async (showId: string): Promise<TeeviShow> => {
    return fetchJson<TeeviShow>(
      `${API_BASE}/shows/${encodeURIComponent(showId)}`
    )
  },

  fetchEpisodes: async (
    showId: string,
    season: number
  ): Promise<TeeviShowEpisode[]> => {
    return fetchJson<TeeviShowEpisode[]>(
      `${API_BASE}/shows/${encodeURIComponent(showId)}/seasons/${season}`
    )
  },

  fetchFeedCollections: async (): Promise<TeeviFeedCollection[]> => {
    return fetchJson<TeeviFeedCollection[]>(`${API_BASE}/feed/collections`)
  },

  fetchTrendingShows: async (): Promise<TeeviShow[]> => {
    return fetchJson<TeeviShow[]>(`${API_BASE}/feed/trending`)
  },
} satisfies TeeviFeedExtension
```

### Live TV Extension

`vite.config.ts`:

```typescript
import { defineConfig } from "vite"
import teevi from "@teeviapp/vite"

export default defineConfig({
  plugins: [
    teevi({
      name: "Live Channels Extension",
      capabilities: ["live"],
    }),
  ],
})
```

`src/index.ts`:

```typescript
import type {
  TeeviLiveChannel,
  TeeviLiveExtension,
  TeeviLiveProgram,
  TeeviVideoAsset,
} from "@teeviapp/core"

const API_BASE = "https://api.example.com"

export default {
  fetchLiveChannels: async (): Promise<TeeviLiveChannel[]> => {
    const response = await fetch(`${API_BASE}/live/channels`)
    if (!response.ok) {
      throw new Error(`Failed to load channels: HTTP ${response.status}`)
    }
    return (await response.json()) as TeeviLiveChannel[]
  },

  fetchChannelPrograms: async (
    startDate?: string,
    endDate?: string
  ): Promise<TeeviLiveProgram[]> => {
    const url = new URL(`${API_BASE}/live/programs`)
    if (startDate) url.searchParams.set("startDate", startDate)
    if (endDate) url.searchParams.set("endDate", endDate)

    const response = await fetch(url.toString())
    if (!response.ok) {
      throw new Error(`Failed to load programs: HTTP ${response.status}`)
    }
    return (await response.json()) as TeeviLiveProgram[]
  },

  fetchLiveVideoAsset: async (
    channelId: string
  ): Promise<TeeviVideoAsset | null> => {
    const response = await fetch(
      `${API_BASE}/live/channels/${encodeURIComponent(channelId)}/stream`
    )
    if (response.status === 404 || response.status === 204) {
      return null
    }
    if (!response.ok) {
      throw new Error(`Failed to load live stream: HTTP ${response.status}`)
    }
    return (await response.json()) as TeeviVideoAsset
  },
} satisfies TeeviLiveExtension
```

### Authenticated Video Extension

`vite.config.ts`:

```typescript
import { defineConfig } from "vite"
import teevi from "@teeviapp/vite"

export default defineConfig({
  plugins: [
    teevi({
      name: "Authenticated Video Extension",
      capabilities: ["metadata", "video", "auth"],
      auth: {
        required: true,
        methods: [
          {
            type: "credentials",
            fields: [
              {
                id: "username",
                name: "Username",
                type: "username",
                required: true,
              },
              {
                id: "password",
                name: "Password",
                type: "password",
                required: true,
                secret: true,
              },
            ],
          },
        ],
      },
    }),
  ],
})
```

`src/index.ts`:

```typescript
import type {
  TeeviAuthExtension,
  TeeviShow,
  TeeviShowEntry,
  TeeviShowEpisode,
  TeeviVideoAsset,
  TeeviVideoExtension,
} from "@teeviapp/core"

const API_BASE = "https://api.example.com"

type AuthSecrets = {
  accessToken: string
  refreshToken: string
}

type LoginResponse = {
  accessToken: string
  refreshToken: string
  expiresInSeconds: number
  username: string
}

async function fetchAuthorizedJson<T>(url: string): Promise<T> {
  let session = await Teevi.auth?.getSession<AuthSecrets>()
  if (!session) {
    throw new Error("Please sign in to access this content.")
  }

  let response = await fetch(url, {
    headers: { Authorization: `Bearer ${session.secrets.accessToken}` },
  })
  if (response.status === 401) {
    session = await Teevi.auth?.refreshSession<AuthSecrets>()
    if (!session) {
      throw new Error("Session expired. Please sign in again.")
    }
    response = await fetch(url, {
      headers: { Authorization: `Bearer ${session.secrets.accessToken}` },
    })
  }
  if (!response.ok) {
    throw new Error(`Request failed (${response.status}): ${url}`)
  }
  return (await response.json()) as T
}

export default {
  auth: {
    signInWithCredentials: async (credentials) => {
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: credentials.username,
          password: credentials.password,
        }),
      })
      if (response.status === 401 || response.status === 403) {
        return {
          status: "rejected",
          message: "Invalid username or password.",
        }
      }
      if (!response.ok) {
        throw new Error(`Sign-in failed: HTTP ${response.status}`)
      }
      const data = (await response.json()) as LoginResponse
      return {
        status: "authenticated",
        session: {
          secrets: {
            accessToken: data.accessToken,
            refreshToken: data.refreshToken,
          },
          expiresAt: Date.now() + data.expiresInSeconds * 1000,
          account: { username: data.username },
        },
      }
    },

    refreshSession: async (session) => {
      const response = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: session.secrets.refreshToken }),
      })
      if (response.status === 401 || response.status === 403) {
        return { status: "expired", reason: "Session revoked." }
      }
      if (!response.ok) {
        throw new Error(`Session refresh failed: HTTP ${response.status}`)
      }
      const data = (await response.json()) as LoginResponse
      return {
        status: "refreshed",
        session: {
          secrets: {
            accessToken: data.accessToken,
            refreshToken: data.refreshToken,
          },
          expiresAt: Date.now() + data.expiresInSeconds * 1000,
          account: session.account,
        },
      }
    },

    signOut: async (session) => {
      await fetch(`${API_BASE}/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.secrets.accessToken}` },
      })
    },
  },

  fetchShowsByQuery: async (query: string): Promise<TeeviShowEntry[]> => {
    return fetchAuthorizedJson<TeeviShowEntry[]>(
      `${API_BASE}/search?q=${encodeURIComponent(query)}`
    )
  },

  fetchShow: async (showId: string): Promise<TeeviShow> => {
    return fetchAuthorizedJson<TeeviShow>(
      `${API_BASE}/shows/${encodeURIComponent(showId)}`
    )
  },

  fetchEpisodes: async (
    showId: string,
    season: number
  ): Promise<TeeviShowEpisode[]> => {
    return fetchAuthorizedJson<TeeviShowEpisode[]>(
      `${API_BASE}/shows/${encodeURIComponent(showId)}/seasons/${season}`
    )
  },

  fetchVideoAssets: async (mediaId: string): Promise<TeeviVideoAsset[]> => {
    return fetchAuthorizedJson<TeeviVideoAsset[]>(
      `${API_BASE}/media/${encodeURIComponent(mediaId)}/assets`
    )
  },
} satisfies TeeviVideoExtension & TeeviAuthExtension<AuthSecrets>
```
