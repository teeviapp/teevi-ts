# AI Agent and Code Generation Guidelines

This document is a compact, deterministic specification for LLMs, coding agents, and RAG pipelines generating TypeScript code against `teevi-ts` (`@teeviapp/core` `0.11.0`, `@teeviapp/vite` `0.11.0`).

## Mandatory Invariants

1. **Type-only core package**: `@teeviapp/core` exports only TypeScript types (`export type *`). Always use `import type { ... } from "@teeviapp/core"`. Never generate value imports from `@teeviapp/core`.
2. **Default-only plugin package**: `@teeviapp/vite` exports only `export default function teeviPlugin(config: TeeviPluginConfig): Plugin`. Never import named types from `@teeviapp/vite`; use `Parameters<typeof teevi>[0]` if a config type annotation is required.
3. **Single default export in entry point**: Export the extension object via `export default { ... } satisfies <ExtensionType>`. Never add named exports to `src/index.ts` (Rollup changes IIFE exposure from `teevi.<method>` to `teevi.default.<method>`).
4. **Global `Teevi` runtime object**: Access `Teevi.language`, `Teevi.userAgent`, and `Teevi.getInputValueById(id)` as a global inside method bodies — never at top-level module scope and never via `import { Teevi }`. Note that `Teevi.getSession()`, `Teevi.setSession()`, and `Teevi.clearSession()` are declared in `@teeviapp/core` for the `auth` capability and are not yet available in all host runtimes.
5. **Auth capability requires credentials**: If `vite.config.ts` includes `"auth"` in `capabilities`, `credentials` MUST be a non-empty array or the plugin throws synchronously at config load time.
6. **Inherited metadata methods**: Both `TeeviVideoExtension` and `TeeviFeedExtension` extend `TeeviMetadataExtension`. Always implement `fetchShowsByQuery`, `fetchShow`, and `fetchEpisodes` alongside their own methods.
7. **Exact unit and date formats**:
   - `TeeviShow.releaseDate`: `"yyyy-MM-dd"` (e.g., `"2025-03-14"`).
   - `TeeviLiveProgram.startDate` / `TeeviLiveProgram.endDate`: UTC `"YYYY-MM-DDThh:mm:ssZ"` (e.g., `"2026-12-30T20:00:00Z"`).
   - `TeeviShow.duration` / `TeeviShowEpisode.duration`: integer **seconds**.
   - `TeeviSession.expiresAt`: **epoch milliseconds** (`Date.now() + expiresInSeconds * 1000`).
   - Language codes (`language`, `languages`, `hardsubLanguage`): ISO 639-1 (e.g., `"en"`, `"it"`, `"ja"`).
   - `Teevi.language`: BCP 47 tag (may be `undefined`).
8. **Video asset grouping tuple**: `TeeviVideoAsset[]` entries are grouped by `(language, hardsubLanguage, label)` (trimmed, case-insensitive). Same tuple + different `server`/`url` = fallback mirrors tried in array order; different tuple = separate selectable versions. Omit `hardsubLanguage` for soft/embedded subtitles.
9. **Sandbox `fetch` and runtime contract**: Pass a valid `string` URL and plain options `{ method?, body?, headers?, cache? }` where every value in `headers` is strictly a `string` (a single non-string causes all custom headers to be ignored) and force-cache uses `"force_cache"` (underscore). Response objects expose only `url`, `ok` (`200`–`399`), `status`, `json()`, and `text()`. Do not call `new URLSearchParams(...)` directly (use `new URL(...).searchParams`). Treat every extension method call as stateless (do not rely on module-level state or `localStorage` persisting across calls). Never throw non-`Error` values. Never use `setTimeout`, `setInterval`, `atob`, `btoa`, `TextEncoder`, `TextDecoder`, `crypto`, `Request`, `Headers`, `FormData`, `AbortController`, Node.js built-ins, DOM APIs, or `eval`.
10. **Strict compiler compatibility**: Generated code must compile under `strict: true` and `verbatimModuleSyntax: true` with zero implicit `any` and zero unused parameters (prefix intentionally unused parameters with `_`).

## Capability to Interface Mapping

| Capability (`vite.config.ts`) | TypeScript Interface (`@teeviapp/core`) | Inherits                 | Required Methods                                                                                                                                                                                                          | Optional Methods                                                                                    | Extra `vite.config.ts` Requirement                      |
| :---------------------------- | :-------------------------------------- | :----------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------------------------- | :------------------------------------------------------ |
| `"metadata"`                  | `TeeviMetadataExtension`                | —                        | `fetchShowsByQuery(query: string): Promise<TeeviShowEntry[]>`, `fetchShow(showId: string): Promise<TeeviShow>`, `fetchEpisodes(showId: string, season: number): Promise<TeeviShowEpisode[]>`                              | —                                                                                                   | None                                                    |
| `"video"`                     | `TeeviVideoExtension`                   | `TeeviMetadataExtension` | All `TeeviMetadataExtension` methods + `fetchVideoAssets(mediaId: string): Promise<TeeviVideoAsset[]>`                                                                                                                    | —                                                                                                   | Include `"metadata"` and `"video"` in `capabilities`    |
| `"feed"`                      | `TeeviFeedExtension`                    | `TeeviMetadataExtension` | All `TeeviMetadataExtension` methods + `fetchFeedCollections(): Promise<TeeviFeedCollection[]>`, `fetchTrendingShows(): Promise<TeeviShow[]>`                                                                             | —                                                                                                   | Include `"metadata"` and `"feed"` in `capabilities`     |
| `"live"`                      | `TeeviLiveExtension`                    | —                        | `fetchLiveChannels(): Promise<TeeviLiveChannel[]>`, `fetchChannelPrograms(startDate?: string, endDate?: string): Promise<TeeviLiveProgram[]>`, `fetchLiveVideoAsset(channelId: string): Promise<TeeviVideoAsset \| null>` | —                                                                                                   | Include `"live"` in `capabilities`                      |
| `"auth"`                      | `TeeviAuthExtension`                    | —                        | `login(credentials: Record<string, string>): Promise<TeeviSession>`                                                                                                                                                       | `logout?: () => Promise<void>`, `refreshSession?: (session: TeeviSession) => Promise<TeeviSession>` | Non-empty `credentials: TeeviExtensionInput[]` required |

## Anti-Patterns (What NOT to Do)

| Wrong Pattern                                                 | Correct Pattern                                                                     | Reason                                                                                                 |
| :------------------------------------------------------------ | :---------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------- |
| `import { TeeviVideoExtension } from "@teeviapp/core"`        | `import type { TeeviVideoExtension } from "@teeviapp/core"`                         | `@teeviapp/core` uses `export type *`; breaks under `verbatimModuleSyntax: true`.                      |
| `import { Teevi } from "@teeviapp/core"`                      | Access global `Teevi` directly inside methods                                       | `Teevi` is injected globally by the runtime and declared via `declare global`.                         |
| `import type { TeeviPluginConfig } from "@teeviapp/vite"`     | `type Config = Parameters<typeof teevi>[0]`                                         | `@teeviapp/vite` only has a default export.                                                            |
| `export const helper = () => {}; export default { ... }`      | Keep helpers non-exported; only `export default { ... }`                            | Mixed exports change Rollup IIFE output from `teevi.<method>` to `teevi.default.<method>`.             |
| `satisfies TeeviVideoExtension` with only `fetchVideoAssets`  | Implement `fetchShowsByQuery`, `fetchShow`, `fetchEpisodes`, and `fetchVideoAssets` | `TeeviVideoExtension` extends `TeeviMetadataExtension`.                                                |
| `category: "popular"` in `TeeviFeedCollection`                | `category: "hot"`                                                                   | `"popular"` is not in `TeeviFeedCategory` (`"new" \| "hot" \| "recommended" \| "movies" \| "series"`). |
| `duration: 95` (minutes) or `5700000` (ms)                    | `duration: 5700` (seconds)                                                          | Show and episode durations are strictly in seconds.                                                    |
| `expiresAt: Math.floor(Date.now() / 1000) + 3600`             | `expiresAt: Date.now() + 3600 * 1000`                                               | `TeeviSession.expiresAt` is strictly in epoch milliseconds.                                            |
| `releaseDate: "2025-03-14T00:00:00Z"`                         | `releaseDate: "2025-03-14"`                                                         | `TeeviShow.releaseDate` requires `yyyy-MM-dd`.                                                         |
| `startDate: "2026-12-30T20:00:00+01:00"`                      | `startDate: "2026-12-30T19:00:00Z"`                                                 | `TeeviLiveProgram` timestamps require UTC `YYYY-MM-DDThh:mm:ssZ`.                                      |
| `hardsubLanguage: "en"` for HLS soft subtitles                | Omit `hardsubLanguage`                                                              | `hardsubLanguage` is strictly for burned-in hardcoded subtitles.                                       |
| Using `server: "Italian Dub"` to separate languages           | Use `language: "it"` (and `label` for editions)                                     | Same `(language, hardsubLanguage, label)` groups items as fallback mirrors regardless of `server`.     |
| Throwing in `fetchLiveVideoAsset` when offline                | `return null`                                                                       | Offline channels must return `null`.                                                                   |
| `teevi({ name: "App", capabilities: ["auth"] })`              | Provide non-empty `credentials: [...]`                                              | Plugin throws synchronously when `"auth"` is enabled without `credentials`.                            |
| `fetch(new URL("https://api.example.com"))`                   | `fetch("https://api.example.com")`                                                  | Sandbox `fetch` requires a `string` URL and plain options object (passing `URL` returns `undefined`).  |
| `new URLSearchParams("a=1")`                                  | `const u = new URL("https://api.example.com"); u.searchParams.set("a", "1")`        | `URLSearchParams` constructor is not exposed directly; access it via `url.searchParams`.               |
| `fetch(url, { headers: { "X-Num": 123 as any } })`            | `fetch(url, { headers: { "X-Num": String(123) } })`                                 | A single non-string header value causes all custom headers to be silently ignored.                     |
| `response.headers.get("content-type")` / `arrayBuffer()`      | Use only `response.url`, `ok`, `status`, `json()`, `text()`                         | Only those 5 properties are exposed on the sandbox response object.                                    |
| `fetch(url, { cache: "force-cache" })`                        | `fetch(url, { cache: "force_cache" })`                                              | The sandbox expects `"force_cache"` with an underscore.                                                |
| `throw "Not found"`                                           | `throw new Error("Not found")`                                                      | Throwing primitives loses the error name and message.                                                  |
| Caching data across calls in module vars or `localStorage`    | Treat every extension method call as stateless                                      | Neither module-level mutable state nor `localStorage` persists across calls.                           |
| `setTimeout`, `atob`, `btoa`, `TextEncoder`, `crypto`         | Pure ES2020 JavaScript or sandbox-provided APIs only                                | These globals are unavailable in the sandbox.                                                          |
| `const token = Teevi.getInputValueById("token")` at top level | Call `Teevi.getInputValueById("token")` inside methods                              | Inputs are injected per execution before calling the target method.                                    |
| `localStorage.setItem("token", jwt)`                          | Return `TeeviSession` from `login` / `refreshSession`                               | Auth tokens must use host-managed encrypted session storage.                                           |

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
      credentials: [
        { id: "username", name: "Username", required: true },
        { id: "password", name: "Password", required: true, secret: true },
      ],
    }),
  ],
})
```

`src/index.ts`:

```typescript
import type {
  TeeviAuthExtension,
  TeeviSession,
  TeeviShow,
  TeeviShowEntry,
  TeeviShowEpisode,
  TeeviVideoAsset,
  TeeviVideoExtension,
} from "@teeviapp/core"

const API_BASE = "https://api.example.com"

type LoginResponse = {
  accessToken: string
  refreshToken: string
  expiresInSeconds: number
  username: string
}

async function fetchAuthorizedJson<T>(url: string): Promise<T> {
  const session = await Teevi.getSession()
  if (!session) {
    throw new Error("Please sign in to access this content.")
  }

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${session.token}` },
  })
  if (response.status === 401) {
    await Teevi.clearSession()
    throw new Error("Session expired. Please sign in again.")
  }
  if (!response.ok) {
    throw new Error(`Request failed (${response.status}): ${url}`)
  }
  return (await response.json()) as T
}

export default {
  login: async (credentials: Record<string, string>): Promise<TeeviSession> => {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: credentials.username,
        password: credentials.password,
      }),
    })
    if (!response.ok) {
      throw new Error("Invalid username or password")
    }
    const data = (await response.json()) as LoginResponse
    return {
      token: data.accessToken,
      refreshToken: data.refreshToken,
      expiresAt: Date.now() + data.expiresInSeconds * 1000,
      user: { username: data.username },
    }
  },

  refreshSession: async (session: TeeviSession): Promise<TeeviSession> => {
    if (!session.refreshToken) {
      throw new Error("Missing refresh token")
    }
    const response = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    })
    if (!response.ok) {
      throw new Error("Session refresh failed")
    }
    const data = (await response.json()) as LoginResponse
    return {
      token: data.accessToken,
      refreshToken: data.refreshToken,
      expiresAt: Date.now() + data.expiresInSeconds * 1000,
      user: session.user,
    }
  },

  logout: async (): Promise<void> => {
    const session = await Teevi.getSession()
    if (!session) {
      return
    }
    await fetch(`${API_BASE}/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${session.token}` },
    })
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
} satisfies TeeviVideoExtension & TeeviAuthExtension
```
