import type { TeeviSession } from "./types/session"

/**
 * Durable, per-extension key-value storage persisted by the host application.
 *
 * Values survive app restarts, extension updates, and cache clears, and are removed
 * when the extension is uninstalled.
 */
export interface TeeviStorage {
  /**
   * Retrieves the value stored under `key`, or `null` if absent.
   */
  get<T = unknown>(key: string): Promise<T | null>

  /**
   * Persists a non-null JSON-serializable value (or string) under `key`.
   * Rejects with `TypeError` for invalid keys or `null`/`undefined`/non-finite values,
   * and with `QuotaExceededError` when storage limits are exceeded.
   */
  set(key: string, value: unknown): Promise<void>

  /**
   * Deletes the value stored under `key`, if present.
   */
  remove(key: string): Promise<void>

  /**
   * Lists stored keys in lexicographical order, optionally filtered by a case-sensitive `prefix`.
   */
  keys(prefix?: string): Promise<string[]>

  /**
   * Deletes all entries belonging to this extension from durable storage.
   */
  clear(): Promise<void>
}

/**
 * Options passed to {@link TeeviCache.set}.
 */
export interface TeeviCacheSetOptions {
  /**
   * Optional time-to-live in seconds (must be a finite number of at least `0.001` when provided).
   * When omitted, entries remain cached in memory until evicted by host limits or cleared.
   */
  ttlSeconds?: number
}

/**
 * Volatile, in-memory per-extension key-value cache managed by the host application.
 *
 * Entries may carry an optional `ttlSeconds` expiration, are discarded on app restart,
 * may be evicted under memory pressure or host limits, and are cleared automatically when
 * the extension updates, its inputs change, or it is uninstalled.
 */
export interface TeeviCache {
  /**
   * Retrieves a non-expired cached value stored under `key`, or `null` if missing or expired.
   */
  get<T = unknown>(key: string): Promise<T | null>

  /**
   * Stores a non-null JSON-serializable value (or string) under `key`, optionally with a TTL.
   * Rejects with `TypeError` for invalid keys, values, or options/`ttlSeconds`, and with
   * `QuotaExceededError` if a single value exceeds the allowed cache limit.
   */
  set(
    key: string,
    value: unknown,
    options?: TeeviCacheSetOptions
  ): Promise<void>

  /**
   * Returns `true` if a non-expired entry exists for `key` without deserializing its payload into JS.
   */
  has(key: string): Promise<boolean>

  /**
   * Removes the cached entry stored under `key`, if present.
   */
  remove(key: string): Promise<void>

  /**
   * Removes all cached entries belonging to this extension.
   */
  clear(): Promise<void>
}

/**
 * Host-managed session runtime exposed as `Teevi.auth`.
 *
 * The host is the single source of truth for session persistence and guarantees
 * single-flight execution for session refreshes across concurrent calls.
 */
export interface TeeviAuth {
  /**
   * Retrieves the current user session, or `null` if not signed in.
   *
   * If `session.expiresAt` is imminent or elapsed and the extension implements
   * `auth.refreshSession`, the host transparently performs a single-flight refresh
   * before returning.
   */
  getSession<
    TSecrets extends Record<string, string> = Record<string, string>,
  >(): Promise<TeeviSession<TSecrets> | null>

  /**
   * Requests a host-coordinated, single-flight session refresh (for example, after receiving
   * an HTTP 401 response).
   *
   * - Resolves to the refreshed `TeeviSession` when refresh succeeds (or when another
   *   concurrent call already refreshed the session).
   * - Resolves to `null` when re-authentication is required (`status: "expired"`) or when
   *   `auth.refreshSession` is not implemented.
   * - Rejects only on transient failures (such as network errors or timeouts), preserving
   *   the existing session.
   */
  refreshSession<
    TSecrets extends Record<string, string> = Record<string, string>,
  >(): Promise<TeeviSession<TSecrets> | null>

  /**
   * Signals that the current session has been rejected irreversibly and cannot be refreshed.
   * Clears the stored session and marks the extension as requiring sign-in.
   *
   * @param reason Optional user-facing message explaining why sign-in is required.
   */
  invalidateSession(reason?: string): Promise<void>
}

/**
 * Represents the runtime interface for the injected global Teevi object.
 */
export interface TeeviRuntime {
  /**
   * Specifies the current language setting.
   * The language should be provided as a BCP 47 language tag (e.g., "en", "it").
   */
  readonly language?: string

  /**
   * Provides information about the user agent of the client.
   */
  readonly userAgent?: string

  /**
   * Retrieves the configuration value for an input defined in the manifest.
   *
   * @param id - The identifier of the input as defined in the manifest.
   * @returns The input's value, or undefined if the input is not found.
   */
  getInputValueById(id: string): string | undefined

  /**
   * Durable, per-extension key-value storage persisted across calls and restarts.
   * May be `undefined` when not provided by the host runtime or extension policy.
   */
  readonly storage?: TeeviStorage

  /**
   * Volatile, TTL-based per-extension key-value cache.
   * May be `undefined` when not provided by the host runtime or extension policy.
   */
  readonly cache?: TeeviCache

  /**
   * Host-managed authentication session runtime.
   * May be `undefined` when not provided by the host runtime, when the `auth` capability
   * is not enabled, or inside `auth.*` lifecycle hooks (to prevent re-entrancy).
   */
  readonly auth?: TeeviAuth
}

/**
 * Global Teevi object.
 */
declare global {
  var Teevi: TeeviRuntime
}

export {}
