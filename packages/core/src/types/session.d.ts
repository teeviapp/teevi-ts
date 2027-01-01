/**
 * Public user account metadata associated with an authenticated session.
 *
 * Displayed in the host UI and safe to cache outside the Keychain.
 */
export type TeeviAccount = {
  id?: string
  displayName?: string
  username?: string
  email?: string
  avatarURL?: string
}

/**
 * Authenticated user session persisted securely by the host application.
 *
 * - `secrets` is stored encrypted in the host Keychain and never persisted in plaintext.
 * - `expiresAt` enables proactive single-flight refresh by the host shortly before expiry.
 * - `account` holds non-sensitive profile metadata for display in the host UI.
 */
export type TeeviSession<
  TSecrets extends Record<string, string> = Record<string, string>,
> = {
  /**
   * Secret key-value credentials persisted in the host Keychain
   * (e.g., `{ accessToken, refreshToken }`, `{ apiKey }`, or `{ cookie, csrfToken }`).
   */
  secrets: TSecrets

  /**
   * Optional expiration timestamp in Unix epoch milliseconds.
   * When set, the host may proactively invoke `auth.refreshSession` shortly before expiry
   * (for example, ~60 seconds in advance).
   */
  expiresAt?: number

  /** Optional public account profile displayed by the host UI. */
  account?: TeeviAccount
}
