/**
 * Cache policies supported by the Teevi sandbox `fetch` implementation.
 */
export type TeeviFetchCachePolicy =
  | "default"
  | "no-store"
  | "reload"
  | "no-cache"
  | "force-cache"
  | "only-if-cached"

/**
 * Plain request options accepted by the Teevi sandbox `fetch` function.
 */
export interface TeeviFetchOptions {
  /** HTTP request method (e.g., `"GET"`, `"POST"`). */
  method?: string
  /** UTF-8 encoded request body. */
  body?: string
  /**
   * Request headers. Prefer string values; numbers and booleans are stringified,
   * while `null` and `undefined` entries are skipped.
   */
  headers?: Record<string, string | number | boolean | null | undefined>
  /** Cache policy for the HTTP request. */
  cache?: TeeviFetchCachePolicy
}

/**
 * Case-insensitive read-only HTTP response headers reader exposed by sandbox `fetch`.
 */
export interface TeeviFetchHeaders {
  /** Returns the header value for `name` (case-insensitive), or `null` if absent. */
  get(name: string): string | null
  /** Returns `true` if a header named `name` (case-insensitive) is present. */
  has(name: string): boolean
  /** Returns all lowercased header names in sorted order. */
  keys(): string[]
  /** Returns all header values ordered by their corresponding keys. */
  values(): string[]
}

/**
 * Response object resolved by the Teevi sandbox `fetch` function.
 */
export interface TeeviFetchResponse {
  /** Final response URL string. */
  readonly url: string
  /** `true` when `status` is in the `200`–`299` range. */
  readonly ok: boolean
  /** Numeric HTTP status code. */
  readonly status: number
  /** HTTP status reason phrase. */
  readonly statusText: string
  /** Case-insensitive read-only response headers reader. */
  readonly headers: TeeviFetchHeaders
  /** Parses the UTF-8 response body as JSON (rejects with `SyntaxError` on invalid JSON). */
  json(): Promise<unknown>
  /** Decodes the response body as a UTF-8 string. */
  text(): Promise<string>
}
