# Runtime Environment

Teevi executes extensions inside a sandboxed JavaScript runtime — not Node.js and not a browser DOM. The host injects a global `Teevi` object and a constrained subset of Web APIs.

## Execution Model

- **Stateless execution:** Treat every extension method call as stateless. Each call runs in a fresh, isolated environment — do not rely on module-level mutable state or `localStorage` to persist data across separate method invocations or sessions.
- **Return values:** Extension methods may return plain values or Promises. Returned objects and arrays must be JSON-serializable (`Date` serializes as an ISO 8601 string; `NaN` and `Infinity` are serialized as `null`; circular or non-JSON-serializable values resolve to `null`).
- **Execution timeout:** Asynchronous extension method calls must settle within the host execution timeout or they fail with a `TimeoutError`.
- **Error handling:** Prefer throwing or rejecting with an `Error` instance (`new Error("...")`) so error names and stack traces are preserved. Primitive values (such as `throw "failed"`) preserve their string message wrapped as `Error`.

## Global Teevi Object (TeeviRuntime)

`@teeviapp/core` augments the global scope with `Teevi`:

```typescript
import type { TeeviSession } from "@teeviapp/core"

export interface TeeviRuntime {
  readonly language?: string
  readonly userAgent?: string
  getInputValueById(id: string): string | undefined
  getSession(): Promise<TeeviSession | null>
  setSession(session: TeeviSession): Promise<void>
  clearSession(): Promise<void>
}

declare global {
  var Teevi: TeeviRuntime
}
```

TypeScript resolves the global `Teevi` identifier automatically once a file imports at least one type from `@teeviapp/core` (for example, `import type { TeeviVideoExtension } from "@teeviapp/core"`). Do not import `Teevi` as a module export.

### Properties and Methods

| Member              | Signature / Type                           | Runtime Availability                | Description and Edge Cases                                                                                                              |
| :------------------ | :----------------------------------------- | :---------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------- |
| `language`          | `readonly language?: string`               | Available                           | Current device locale language code (e.g., `"en"`, `"it"`), or `undefined`. Always provide a fallback (e.g., `Teevi.language ?? "en"`). |
| `userAgent`         | `readonly userAgent?: string`              | Available                           | The `User-Agent` header configured on the host HTTP client (also sent automatically by `fetch`). May be `undefined`.                    |
| `getInputValueById` | `(id: string) => string \| undefined`      | Available                           | Returns the configured value for an input declared under `inputs` in `vite.config.ts`, or `undefined` if unknown or unset.              |
| `getSession`        | `() => Promise<TeeviSession \| null>`      | SDK contract (host support pending) | Intended to retrieve the persisted user session, resolving to `null` when signed out.                                                   |
| `setSession`        | `(session: TeeviSession) => Promise<void>` | SDK contract (host support pending) | Intended to persist or update the user session in host storage.                                                                         |
| `clearSession`      | `() => Promise<void>`                      | SDK contract (host support pending) | Intended to clear the persisted user session.                                                                                           |

> [!NOTE]
> The session methods (`getSession`, `setSession`, `clearSession`) are declared in `@teeviapp/core` for the `auth` capability, while current host runtimes expose only `language`, `userAgent`, and `getInputValueById`.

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

1. Declare `capabilities: ["auth"]` and a non-empty `credentials` array in `vite.config.ts`.
2. The host collects credential values from the user UI and calls `login(credentials)`.
3. `login` returns a `TeeviSession`; the host persists it securely.
4. On subsequent API calls, extension methods retrieve the session via `await Teevi.getSession()`.
5. Before `session.expiresAt`, the host may call `refreshSession(session)` if implemented.
6. Extensions can explicitly update or remove the stored session via `await Teevi.setSession(nextSession)` or `await Teevi.clearSession()`.

> [!WARNING]
> `Teevi.getSession()`, `Teevi.setSession()`, and `Teevi.clearSession()` are defined in the SDK contract but are not yet available in all host runtimes.

Helper pattern for extensions targeting an auth-enabled host (keep helpers non-exported so `src/index.ts` has only `export default`):

```typescript
import type { TeeviSession } from "@teeviapp/core"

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
  const session: TeeviSession | null = await Teevi.getSession()
  if (!session) {
    throw new Error("Authentication required. Please sign in.")
  }

  const headers: Record<string, string> = {
    ...init?.headers,
    Authorization: `Bearer ${session.token}`,
  }

  const response = (await fetch(url, {
    method: init?.method,
    body: init?.body,
    headers,
  })) as unknown as SandboxResponse

  if (response.status === 401) {
    await Teevi.clearSession()
    throw new Error("Session expired. Please sign in again.")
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
| Storage                | `localStorage` (`getItem`, `setItem`, `removeItem`, `clear`, `length`, `key`) — ephemeral (non-persistent across calls)                                                                             | Available   |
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

### localStorage Subset

`localStorage` provides ephemeral in-memory key-value storage scoped to a single call:

- **Not persistent**: Values are not preserved across separate extension method calls or app restarts.
- **Supported API**: `getItem(key): string | null`, `setItem(key, value)`, `removeItem(key)`, `clear()`, `length: number`, and `key(index): string | null`.
- `key(index)` iterates in deterministic insertion order. Missing keys and out-of-bounds indices return `null`.
- Bracket or property access (e.g., `localStorage["key"] = "value"` or `delete localStorage.key`) does not interact with the backing store. Always use the explicit methods.

### console Subset

- **Supported methods**: `console.debug`, `console.log`, `console.info`, `console.warn`, and `console.error`.
- **Formatting**: Supports primitives, functions, `Date` (ISO 8601), `Error` and its subclasses (e.g., `TypeError`, `RangeError`, `SyntaxError` formatted as `name: message\nstack`), objects/arrays with circular reference protection, and objects without a prototype (`Object.create(null)`).
- **Unsupported methods**: `console.table`, `console.dir`, `console.time`, `console.timeEnd`, `console.group`, `console.groupEnd`, `console.trace`, `console.assert`, `console.count`, and `console.clear`.

## What NOT to Do

- **Do not import `Teevi` from `@teeviapp/core`.** `Teevi` is a global variable declared via `declare global`, not a module export.
- **Do not pass `Request`, `Headers`, `FormData`, or `AbortSignal` to `fetch`.** Pass a `string` or `URL` instance and a plain options object.
- **Do not access `response.blob()`, `response.arrayBuffer()`, `response.bytes()`, `response.clone()`, or `response.body`.** Only `url`, `ok`, `status`, `statusText`, `headers`, `json()`, and `text()` exist on the response object.
- **Do not expect `localStorage` or module-level variables to persist across extension method calls.** Treat every method call as stateless.
- **Do not use bracket notation on `localStorage`.** Always call `getItem`, `setItem`, `removeItem`, `clear`, and `key`.
- **Do not throw non-`Error` values (such as `throw "failed"`).** Prefer `new Error("failed")` so error names and stack traces are preserved.
- **Do not use `setTimeout`, `setInterval`, `atob`, `btoa`, `TextEncoder`, `TextDecoder`, `crypto`, `Request`, `Response`, or `Headers` constructors.** They are not provided in the sandbox.
- **Do not call `Teevi.getSession()`, `Teevi.setSession()`, or `Teevi.clearSession()` assuming they are available in all host runtimes.** They are part of the SDK contract, with host support still pending.
