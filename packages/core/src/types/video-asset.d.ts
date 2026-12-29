/**
 * Represents a playable video asset with a URL, optional HTTP headers,
 * and optional version and mirror metadata.
 *
 * ### Grouping: Versions vs. Fallback Mirrors
 * Assets returned by {@link TeeviVideoExtension.fetchVideoAssets} are grouped by
 * the tuple `(language, hardsubLanguage, label)` (whitespace-trimmed and compared
 * case-insensitively; omitted values match other omitted values):
 *
 * - **Fallback mirrors:** Multiple assets with the exact same
 *   `(language, hardsubLanguage, label)` tuple—typically differing in `server`
 *   and/or `url`—are treated as mirrors of the **same** version. The player tries
 *   them sequentially in array order and automatically falls back to the next
 *   mirror if playback fails. Duplicate URLs within the same version are ignored.
 * - **Selectable versions:** Assets that differ in `language`, `hardsubLanguage`,
 *   or `label` are exposed as separate user-selectable versions in the player.
 *
 * @example
 * ```ts
 * const assets: TeeviVideoAsset[] = [
 *   // Japanese audio with burned-in Italian subtitles (2 fallback mirrors)
 *   {
 *     url: "https://cdn-a.example.com/episode-1-sub-it.m3u8",
 *     language: "ja",
 *     hardsubLanguage: "it",
 *     server: "Server 1",
 *   },
 *   {
 *     url: "https://cdn-b.example.com/episode-1-sub-it.m3u8",
 *     language: "ja",
 *     hardsubLanguage: "it",
 *     server: "Server 2",
 *   },
 *   // Italian dubbed audio (separate selectable version)
 *   {
 *     url: "https://cdn-a.example.com/episode-1-dub-it.m3u8",
 *     language: "it",
 *     server: "Server 1",
 *   },
 *   // Alternate editions of the same audio language
 *   {
 *     url: "https://cdn-a.example.com/movie-color.m3u8",
 *     language: "en",
 *     label: "Color",
 *   },
 *   {
 *     url: "https://cdn-a.example.com/movie-bw.m3u8",
 *     language: "en",
 *     label: "Black & White",
 *   },
 * ]
 * ```
 */
export type TeeviVideoAsset = {
  /** Direct playable URL of the video asset. */
  url: string

  /** Optional HTTP headers required when requesting this video asset. */
  headers?: Record<string, string>

  /**
   * Optional spoken audio language of this stream in ISO 639-1 format
   * (e.g., `"ja"`, `"it"`, `"en"`).
   */
  language?: string

  /**
   * Optional language of burned-in (hardcoded) subtitles in ISO 639-1 format
   * (e.g., `"it"`). Omit when subtitles are soft/selectable tracks embedded
   * inside the stream (e.g., HLS or MP4 subtitle tracks).
   */
  hardsubLanguage?: string

  /**
   * Optional human-readable edition or custom version label shown in the player
   * (e.g., `"Black & White"`, `"Director's Cut"`, `"Uncensored"`).
   *
   * Two assets that share `language` and `hardsubLanguage` with the same `label`
   * (case-insensitive) are grouped as fallback mirrors; differing `label` values
   * create separate selectable versions.
   */
  label?: string

  /**
   * Optional mirror or server name (e.g., `"Server 1"`, `"Server 2"`,
   * `"Primary"`, `"Backup"`).
   *
   * Changing only `server` (and `url`) while keeping `(language, hardsubLanguage, label)`
   * identical defines a fallback mirror of the same version rather than a new version.
   */
  server?: string
}
