import type { TeeviRuntime } from "./teevi-runtime"
import type {
  TeeviFetchCachePolicy,
  TeeviFetchHeaders,
  TeeviFetchOptions,
  TeeviFetchResponse,
} from "./types/fetch"

export type {
  TeeviFetchCachePolicy,
  TeeviFetchHeaders,
  TeeviFetchOptions,
  TeeviFetchResponse,
}

declare global {
  /** Global Teevi runtime object injected by the host sandbox. */
  var Teevi: TeeviRuntime

  /**
   * Constrained Fetch API exposed by the Teevi sandbox.
   *
   * Accepts a URL string or any object with a string `href` (such as a `URL` instance)
   * and plain request options `{ method?, body?, headers?, cache? }`.
   */
  function fetch(
    url: string | { readonly href: string },
    options?: TeeviFetchOptions
  ): Promise<TeeviFetchResponse>

  /**
   * Subset of `URLSearchParams` exposed by the Teevi sandbox.
   *
   * Note: `entries()`, `forEach()`, and `for...of` iteration are not available in the sandbox.
   */
  interface URLSearchParams {
    readonly size: number
    get(name: string): string | null
    getAll(name: string): string[]
    set(name: string, value: string): void
    append(name: string, value: string): void
    delete(name: string): void
    has(name: string): boolean
    keys(): string[]
    values(): string[]
    sort(): void
    toString(): string
  }

  var URLSearchParams: {
    prototype: URLSearchParams
    new (
      init?:
        | string
        | URLSearchParams
        | readonly (readonly [string, string])[]
        | Record<string, string>
    ): URLSearchParams
  }

  /**
   * Subset of `URL` exposed by the Teevi sandbox.
   *
   * Note: `URL.parse()` and `URL.canParse()` are not available in the sandbox.
   */
  interface URL {
    href: string
    protocol: string
    host: string
    hostname: string
    port: string
    pathname: string
    search: string
    hash: string
    username: string
    password: string
    readonly origin: string
    readonly searchParams: URLSearchParams
    toString(): string
  }

  var URL: {
    prototype: URL
    new (url: string | URL, base?: string | URL): URL
  }

  /**
   * Subset of `Console` exposed by the Teevi sandbox (backed by host OSLog).
   */
  interface Console {
    debug(...data: unknown[]): void
    log(...data: unknown[]): void
    info(...data: unknown[]): void
    warn(...data: unknown[]): void
    error(...data: unknown[]): void
  }

  var console: Console
}
