# Runtime Environment

Teevi executes extensions inside a sandboxed JavaScript runtime — not Node.js and not a browser DOM. The host injects a global `Teevi` object and a constrained subset of Web APIs.

## Execution Model

- **Stateless execution:** Treat every extension method call as an isolated JavaScript execution — do not rely on module-level mutable state to persist data across calls. When available, use `Teevi.storage` for small durable state and `Teevi.cache` for volatile in-memory cached data (always guard access since both are optional).
- **Return values:** Extension methods may return plain values or Promises. Returned objects and arrays must be JSON-serializable (`Date` serializes as an ISO 8601 string; `NaN` and `Infinity` are serialized as `null`; circular or non-JSON-serializable values resolve to `null`).
- **Execution timeout:** Asynchronous extension method calls must settle within the host execution timeout or they fail with a `TimeoutError`.
- **Error handling:** Prefer throwing or rejecting with an `Error` instance (`new Error("...")`) so error names and stack traces are preserved. Primitive values (such as `throw "failed"`) preserve their string message wrapped as `Error`.

## Global Teevi Object (TeeviRuntime)

`@teeviapp/core` augments the global scope with `Teevi`:

```typescript
import type { TeeviAuth, TeeviCache, TeeviStorage } from "@teeviapp/core"

export interface TeeviRuntime {
  readonly language?: string
  readonly userAgent?: string
  getInputValueById(id: string): string | undefined
  readonly storage?: TeeviStorage
  readonly cache?: TeeviCache
  readonly auth?: TeeviAuth
}

declare global {
  var Teevi: TeeviRuntime
}
```

TypeScript resolves the global `Teevi` identifier automatically once a file imports at least one type from `@teeviapp/core` (for example, `import type { TeeviVideoExtension } from "@teeviapp/core"`). Do not import `Teevi` as a module export.

### Properties and Methods

| Member              | Signature / Type                      | Runtime Availability                | Description and Edge Cases                                                                                                                    |
| :------------------ | :------------------------------------ | :---------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------- |
| `language`          | `readonly language?: string`          | Available                           | Current device locale language code (e.g., `"en"`, `"it"`), or `undefined`. Always provide a fallback (e.g., `Teevi.language ?? "en"`).       |
| `userAgent`         | `readonly userAgent?: string`         | Available                           | The `User-Agent` header configured on the host HTTP client (also sent automatically by `fetch`). May be `undefined`.                          |
| `getInputValueById` | `(id: string) => string \| undefined` | Available                           | Returns the configured value for an input declared under `inputs` in `vite.config.ts`, or `undefined` if unknown or unset.                    |
| `storage`           | `readonly storage?: TeeviStorage`     | Available (optional)                | Durable, per-extension isolated async key-value store persisted across restarts and cache clears. May be `undefined` if disabled by the host. |
| `cache`             | `readonly cache?: TeeviCache`         | Available (optional)                | Volatile, in-memory per-extension async key-value cache with optional TTL and automatic memory eviction. May be `undefined`.                  |
| `auth`              | `readonly auth?: TeeviAuth`           | SDK contract (host support pending) | Host-managed session API (`getSession`, `refreshSession`, `invalidateSession`). Omitted when unsupported or inside `auth.*` lifecycle hooks.  |

> [!NOTE]
> `Teevi.auth` is declared in `@teeviapp/core` as optional (`readonly auth?: TeeviAuth`) for the `auth` capability, while current host runtimes expose `language`, `userAgent`, `getInputValueById`, `storage`, and `cache`. Always guard access (`Teevi.auth?.getSession()`).

## Persistent Storage (`Teevi.storage`) and Cache (`Teevi.cache`)

Each extension may receive isolated, async host-backed persistence APIs scoped to its extension ID and origin URL. Both `Teevi.storage` and `Teevi.cache` are optional (`undefined` when omitted by the host runtime or extension policy), so always guard access (e.g., `Teevi.storage?.get(...)` or `if (Teevi.cache)`). Values may be strings or any non-null JSON-serializable value (`object`, `array`, `number`, `boolean`); `null`, `undefined`, non-finite numbers (`NaN`, `Infinity`), and values that serialize to JSON `null` (such as `new Date(NaN)` or `{ toJSON: () => null }`) reject with `TypeError`. Invalid or oversized keys reject with `TypeError`; value/quota/entry-limit violations reject with `QuotaExceededError`. Use `remove(key)` to delete a key. Excessive unawaited concurrent host calls reject with `QuotaExceededError`.

> [!WARNING]
> Neither `Teevi.storage` nor `Teevi.cache` is an encrypted Keychain secret store. Never persist passwords, API keys, or user auth tokens in them — use manifest `inputs` (with `secret: true`) for user-supplied API keys or `auth` / `TeeviSession` for authenticated sessions.

### `Teevi.storage` (Durable Key-Value Store)

Use `Teevi.storage` for small durable state that must survive app restarts, extension updates, and cache clears (for example, a stable device/client ID, sync cursors, or discovered server capabilities). Entries are removed only when the extension is uninstalled or `clear()` is called.

```typescript
export interface TeeviStorage {
  get<T = unknown>(key: string): Promise<T | null>
  set(key: string, value: unknown): Promise<void>
  remove(key: string): Promise<void>
  keys(prefix?: string): Promise<string[]>
  clear(): Promise<void>
}
```

- **Default quotas:** 256 bytes per key (oversized keys reject with `TypeError`), 256 KB per value, 1 MB total (counting key + value UTF-8 bytes), and 500 entries per extension. Value, total-size, and entry-count violations reject with `QuotaExceededError`.
- **`keys(prefix?)`:** Returns keys in sorted lexicographical order. When `prefix` is provided, it must be a string (within the max key byte length) matched using case-sensitive prefix comparison; passing `null`, functions, symbols, or other non-string values rejects with `TypeError`.
- **Lifecycle & isolation:** Scoped per extension ID and origin URL; preserved across `Teevi.cache.clear()`, extension updates, and extension input updates; deleted automatically on uninstall.

```typescript
async function getOrCreateClientId(): Promise<string> {
  const existing = await Teevi.storage?.get<string>("clientId")
  if (existing) {
    return existing
  }
  const created = `teevi-${Date.now()}-${Math.random().toString(36).slice(2)}`
  await Teevi.storage?.set("clientId", created)
  return created
}
```

### `Teevi.cache` (In-Memory Key-Value Cache)

Use `Teevi.cache` for temporary or recomputable non-secret data (for example, mirror discovery results, parsed EPG/M3U payloads, compact catalog indices, or public API configuration). Entries live in memory, are discarded when the app restarts, and may be evicted automatically by the host under memory pressure or global cache limits.

```typescript
export interface TeeviCacheSetOptions {
  ttlSeconds?: number
}

export interface TeeviCache {
  get<T = unknown>(key: string): Promise<T | null>
  set(
    key: string,
    value: unknown,
    options?: TeeviCacheSetOptions
  ): Promise<void>
  has(key: string): Promise<boolean>
  remove(key: string): Promise<void>
  clear(): Promise<void>
}
```

- **Optional TTL:** `options` and `options.ttlSeconds` are optional. When omitted, entries remain cached in memory until evicted by host limits/memory pressure or cleared. When provided, `options.ttlSeconds` must be a finite number of at least `0.001` seconds (rejects with `TypeError` otherwise, including `null`, `NaN`, `Infinity`, or sub-millisecond values such as `Number.MIN_VALUE`); values above the host maximum (24 hours by default) are clamped.
- **Default quotas:** 256 bytes per key (oversized keys reject with `TypeError`), 2 MB per value, and a shared global in-memory host budget across all extensions (typically 16 MB total / 500 entries; limits may vary by host). A single value exceeding the limit rejects with `QuotaExceededError`.
- **`has(key)`:** Checks whether a non-expired entry exists without deserializing its payload into JavaScript memory.
- **Lifecycle & isolation:** Scoped per extension ID and origin URL; discarded on app restart or OS memory pressure, and cleared automatically on extension updates, when extension inputs change, when the user clears cache, or when the extension is uninstalled.
- **Large payload tip:** Plain strings avoid JSON serialization/deserialization overhead. For large catalogs or EPG schedules, storing compact line-delimited text can reduce allocation during repeated searches.

```typescript
async function fetchWithCache<T>(
  cacheKey: string,
  loader: () => Promise<T>,
  ttlSeconds?: number
): Promise<T> {
  const cached = await Teevi.cache?.get<T>(cacheKey)
  if (cached !== null && cached !== undefined) {
    return cached
  }
  const value = await loader()
  await Teevi.cache?.set(
    cacheKey,
    value,
    ttlSeconds !== undefined ? { ttlSeconds } : undefined
  )
  return value
}
```

## Reading User Inputs

1. Declare inputs in `vite.config.ts`:

```typescript
import { defineConfig } from "vite"
import teevi from "@teeviapp/vite"

export default defineConfig({
  plugins: [
    teevi({
      name: "Configurable Extension",
      capabilities: ["metadata"],
      inputs: [
        { id: "baseUrl", name: "Server URL", required: true },
        { id: "apiKey", name: "API Key", required: false, secret: true },
      ],
    }),
  ],
})
```

2. Read input values **inside** extension method calls (not at module top level):

```typescript
import type {
  TeeviMetadataExtension,
  TeeviShow,
  TeeviShowEntry,
  TeeviShowEpisode,
} from "@teeviapp/core"

function getBaseUrl(): string {
  const value = Teevi.getInputValueById("baseUrl")?.trim()
  if (!value) {
    throw new Error("Missing required input: baseUrl")
  }
  return value.replace(/\/+$/, "")
}

function getHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    "Accept-Language": Teevi.language ?? "en",
  }
  const apiKey = Teevi.getInputValueById("apiKey")
  if (apiKey) {
    headers["X-API-Key"] = apiKey
  }
  return headers
}

export default {
  fetchShowsByQuery: async (query: string): Promise<TeeviShowEntry[]> => {
    const response = await fetch(
      `${getBaseUrl()}/search?q=${encodeURIComponent(query)}`,
      { headers: getHeaders() }
    )
    if (!response.ok) {
      throw new Error(`Search failed: HTTP ${response.status}`)
    }
    return (await response.json()) as TeeviShowEntry[]
  },

  fetchShow: async (showId: string): Promise<TeeviShow> => {
    const response = await fetch(
      `${getBaseUrl()}/shows/${encodeURIComponent(showId)}`,
      { headers: getHeaders() }
    )
    if (!response.ok) {
      throw new Error(`Show ${showId} not found`)
    }
    return (await response.json()) as TeeviShow
  },

  fetchEpisodes: async (
    showId: string,
    season: number
  ): Promise<TeeviShowEpisode[]> => {
    const response = await fetch(
      `${getBaseUrl()}/shows/${encodeURIComponent(showId)}/seasons/${season}`,
      { headers: getHeaders() }
    )
    if (!response.ok) {
      throw new Error(`Episodes failed: HTTP ${response.status}`)
    }
    return (await response.json()) as TeeviShowEpisode[]
  },
} satisfies TeeviMetadataExtension
```

## Authentication and Session Management

The SDK (`@teeviapp/core` and `@teeviapp/vite`) defines the following host-managed authentication lifecycle:

1. Declare `capabilities: ["auth"]` and an `auth` configuration (`required` + non-empty `methods`) in `vite.config.ts`.
2. The host drives the sign-in UI (`credentials` form or `oauth` browser session via `ASWebAuthenticationSession` + PKCE) and calls `auth.signInWithCredentials(credentials)` or `auth.signInWithOAuth(callback)`.
3. When the handler returns `{ status: "authenticated", session }`, the host persists `session.secrets` securely in Keychain and caches `session.account` / `session.expiresAt` for UI display and proactive refresh.
4. On subsequent media calls, extension methods retrieve the session via `await Teevi.auth?.getSession<MySecrets>()`. If `expiresAt` is imminent (for example, within ~60 seconds), the host transparently runs a single-flight `auth.refreshSession(session)` before returning.
5. On an unexpected HTTP `401`, the extension calls `await Teevi.auth?.refreshSession<MySecrets>()` to request a host-coordinated single-flight refresh and retry the request in place, or `await Teevi.auth?.invalidateSession(reason)` when a non-refreshable token is revoked.
6. During sign-out, the host invokes `auth.signOut(session)` (best-effort) and always clears the local session.

> [!WARNING]
> `Teevi.auth` (`getSession`, `refreshSession`, `invalidateSession`) is defined in the SDK contract as optional (`readonly auth?: TeeviAuth`) because host support is still pending. Inside `auth.*` lifecycle hooks (such as `auth.refreshSession`), `Teevi.auth` is intentionally omitted to prevent re-entrancy.

Helper pattern for extensions targeting an auth-enabled host (keep helpers non-exported so `src/index.ts` has only `export default`):

```typescript
import type { TeeviSession } from "@teeviapp/core"

type MySecrets = {
  accessToken: string
  refreshToken: string
}

type SandboxResponse = {
  url: string
  ok: boolean
  status: number
  statusText: string
  headers: {
    get: (name: string) => string | null
    has: (name: string) => boolean
    keys: () => string[]
    values: () => string[]
  }
  json: () => Promise<unknown>
  text: () => Promise<string>
}

async function authenticatedFetch(
  url: string,
  init?: { method?: string; body?: string; headers?: Record<string, string> }
): Promise<SandboxResponse> {
  let session: TeeviSession<MySecrets> | null =
    (await Teevi.auth?.getSession<MySecrets>()) ?? null
  if (!session) {
    throw new Error("Authentication required. Please sign in.")
  }

  const performRequest = async (accessToken: string) =>
    (await fetch(url, {
      method: init?.method,
      body: init?.body,
      headers: {
        ...init?.headers,
        Authorization: `Bearer ${accessToken}`,
      },
    })) as unknown as SandboxResponse

  let response = await performRequest(session.secrets.accessToken)

  if (response.status === 401) {
    session = (await Teevi.auth?.refreshSession<MySecrets>()) ?? null
    if (!session) {
      throw new Error("Session expired. Please sign in again.")
    }
    response = await performRequest(session.secrets.accessToken)
  }

  return response
}
```

## Sandbox Web APIs

### Availability Matrix

| Category               | APIs                                                                                                                                                                                                | Status      |
| :--------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------- |
| Language & Runtime     | ES2020 built-ins (`Promise`, `JSON`, `Map`, `Set`, `RegExp`, `Date`, `Math`), `Teevi`                                                                                                               | Available   |
| Networking             | `fetch(url, options?)` (constrained subset; see below)                                                                                                                                              | Available   |
| Storage                | `Teevi.storage` (`get`, `set`, `remove`, `keys`, `clear`) and `Teevi.cache` (`get`, `set`, `has`, `remove`, `clear`)                                                                                | Available   |
| Web Storage            | `localStorage`, `sessionStorage`, `indexedDB`                                                                                                                                                       | Unavailable |
| URL Parsing            | `URL`, `URLSearchParams` (see below)                                                                                                                                                                | Available   |
| Logging                | `console.debug`, `console.log`, `console.info`, `console.warn`, `console.error`                                                                                                                     | Available   |
| Node.js Built-ins      | `fs`, `path`, `crypto`, `http`, `https`, `os`, `Buffer`, `process`, `require`                                                                                                                       | Unavailable |
| Timers                 | `setTimeout`, `clearTimeout`, `setInterval`, `clearInterval`                                                                                                                                        | Unavailable |
| Encoding & Crypto      | `atob`, `btoa`, `TextEncoder`, `TextDecoder`, `crypto`, `SubtleCrypto`                                                                                                                              | Unavailable |
| Fetch & Stream Classes | `Request`, `Response`, `Headers`, `FormData`, `AbortController`, `AbortSignal`, `Blob`, `ReadableStream` (response objects expose a read-only `headers` reader, but `new Headers()` is unavailable) | Unavailable |
| DOM & Browser Globals  | `window`, `document`, `navigator`, `location`, `XMLHttpRequest`, `WebSocket`, `DOMParser`                                                                                                           | Unavailable |
| Dynamic Code Execution | `eval`, `new Function`                                                                                                                                                                              | Unavailable |

### fetch Behavior and Constraints

The sandbox `fetch` function accepts a URL `string` or `URL` instance and an optional plain options object:

- **`url`**: Must be a valid URL `string` or a `URL` instance (or object with a string `href` property). Missing or invalid URLs return a rejected `Promise` with `TypeError`.
- **Supported `options` properties** (only these four keys are read):
  - `method?: string` — HTTP method (e.g., `"GET"`, `"POST"`).
  - `body?: string` — UTF-8 encoded request body.
  - `headers?: Record<string, string>` — Prefer `string` values. Entries are processed individually (`number` and `boolean` values are converted to strings; `undefined` and `null` entries are skipped without affecting other headers). Custom headers override default host headers (including `User-Agent`).
  - `cache?: string` — Supported values: `"no-store"`, `"reload"`, `"no-cache"`, `"force-cache"` (legacy `"force_cache"` is also accepted for backwards compatibility), and `"only-if-cached"`. Any other value falls back to the default cache policy.
- **Default `User-Agent`**: Automatically attached by the host (exposed via `Teevi.userAgent`).

The resolved response object exposes these seven properties:

| Property     | Type                                                                                      | Behavior                                                                                              |
| :----------- | :---------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------- |
| `url`        | `string`                                                                                  | Final response URL.                                                                                   |
| `ok`         | `boolean`                                                                                 | `true` for HTTP status codes `200`–`299`.                                                             |
| `status`     | `number`                                                                                  | HTTP status code.                                                                                     |
| `statusText` | `string`                                                                                  | HTTP status reason phrase.                                                                            |
| `headers`    | `{ get(name): string \| null; has(name): boolean; keys(): string[]; values(): string[] }` | Case-insensitive read-only header reader (`get` returns `null` when absent).                          |
| `json()`     | `() => Promise<unknown>`                                                                  | Returns a `Promise` resolving to the parsed JSON value, rejecting with `SyntaxError` on invalid JSON. |
| `text()`     | `() => Promise<string>`                                                                   | Returns a `Promise<string>` resolving to the UTF-8 decoded response body.                             |

Not exposed on the response object: `blob()`, `arrayBuffer()`, `bytes()`, `clone()`, `body`, `redirected`, and `bodyUsed`. On `response.headers`, `entries()`, `forEach()`, `for...of` iteration, and mutating methods are not exposed.

### URL and URLSearchParams Subset

The sandbox exposes a subset of `URL` and `URLSearchParams`:

- **`new URL(url, base?)`**: `base` may be a `string` or another `URL` instance. Missing or invalid URLs throw `TypeError` (as does assigning an invalid URL to `url.href`).
- **Writable `URL` properties**: `href`, `protocol`, `host`, `hostname`, `port`, `pathname`, `search`, `hash`, `username`, `password`.
- **Read-only `URL` properties**: `origin`, `searchParams`.
- **`URL` method**: `toString()` (returns `href`).
- **Unsupported on `URL`**: `URL.canParse()` and `URL.parse()`.
- **`new URLSearchParams(init?)`**: Can be constructed directly with no arguments, a query `string` (with optional leading `?`; decodes `+` as space and preserves valueless parameters such as `?flag` as `""`), a plain object (preserving key insertion order), an array of `[key, value]` pairs, or another `URLSearchParams` instance (cloned independently). Also accessible via `url.searchParams`.
- **Supported `URLSearchParams` properties and methods**:
  - `size: number`
  - `get(name): string | null`
  - `getAll(name): string[]`
  - `set(name, value)` — updates the first matching entry in place and removes any subsequent duplicates.
  - `append(name, value)`
  - `delete(name)`
  - `has(name): boolean`
  - `keys(): string[]`
  - `values(): string[]`
  - `sort()`
  - `toString()` — percent-encodes reserved characters and spaces as `%20` (not `+`).
- **Unsupported on `URLSearchParams`**: `entries()`, `forEach()`, and `for...of` iteration.

### console Subset

- **Supported methods**: `console.debug`, `console.log`, `console.info`, `console.warn`, and `console.error`.
- **Formatting**: Supports primitives, functions, `Date` (ISO 8601), `Error` and its subclasses (e.g., `TypeError`, `RangeError`, `SyntaxError` formatted as `name: message\nstack`), objects/arrays with circular reference protection, and objects without a prototype (`Object.create(null)`).
- **Unsupported methods**: `console.table`, `console.dir`, `console.time`, `console.timeEnd`, `console.group`, `console.groupEnd`, `console.trace`, `console.assert`, `console.count`, and `console.clear`.

## What NOT to Do

- **Do not import `Teevi` from `@teeviapp/core`.** `Teevi` is a global variable declared via `declare global`, not a module export.
- **Do not pass `Request`, `Headers`, `FormData`, or `AbortSignal` to `fetch`.** Pass a `string` or `URL` instance and a plain options object.
- **Do not access `response.blob()`, `response.arrayBuffer()`, `response.bytes()`, `response.clone()`, or `response.body`.** Only `url`, `ok`, `status`, `statusText`, `headers`, `json()`, and `text()` exist on the response object.
- **Do not use `localStorage` or rely on module-level variables to persist data across calls.** Use `Teevi.storage` for durable state and `Teevi.cache` for volatile in-memory cached data.
- **Do not pass `null`, `undefined`, or non-finite numbers (`NaN`, `Infinity`) to `Teevi.storage.set` or `Teevi.cache.set`.** Use `remove(key)` to delete an entry.
- **Do not throw non-`Error` values (such as `throw "failed"`).** Prefer `new Error("failed")` so error names and stack traces are preserved.
- **Do not use `setTimeout`, `setInterval`, `atob`, `btoa`, `TextEncoder`, `TextDecoder`, `crypto`, `Request`, `Response`, or `Headers` constructors.** They are not provided in the sandbox.
- **Do not call `Teevi.auth` without guarding optionality or from inside `auth.*` lifecycle hooks.** `Teevi.auth` is optional (`undefined` when unsupported or inside `auth.refreshSession` / `auth.signOut` to prevent re-entrancy).
