# Extensions API Reference

This document specifies every capability interface exported by `@teeviapp/core`, including exact TypeScript signatures, parameter and return tables, edge cases, and complete examples.

All types in `@teeviapp/core` are exported as types only (`export type *`). Always import them with `import type`.

## Capabilities Overview

| Capability ID (`vite.config.ts`) | TypeScript Interface     | Extends                  | Required Methods                                                                                | Optional Methods                      |
| :------------------------------- | :----------------------- | :----------------------- | :---------------------------------------------------------------------------------------------- | :------------------------------------ |
| `"metadata"`                     | `TeeviMetadataExtension` | —                        | `fetchShowsByQuery`, `fetchShow`, `fetchEpisodes`                                               | —                                     |
| `"video"`                        | `TeeviVideoExtension`    | `TeeviMetadataExtension` | `fetchShowsByQuery`, `fetchShow`, `fetchEpisodes`, `fetchVideoAssets`                           | —                                     |
| `"feed"`                         | `TeeviFeedExtension`     | `TeeviMetadataExtension` | `fetchShowsByQuery`, `fetchShow`, `fetchEpisodes`, `fetchFeedCollections`, `fetchTrendingShows` | —                                     |
| `"live"`                         | `TeeviLiveExtension`     | —                        | `fetchLiveChannels`, `fetchChannelPrograms`, `fetchLiveVideoAsset`                              | —                                     |
| `"auth"`                         | `TeeviAuthExtension`     | —                        | `auth.signInWithCredentials` and/or `auth.signInWithOAuth`                                      | `auth.refreshSession`, `auth.signOut` |

## TeeviMetadataExtension

Provides search, show details, and episode listing for movies and TV series.

```typescript
export type TeeviMetadataExtension = {
  fetchShowsByQuery: (query: string) => Promise<TeeviShowEntry[]>
  fetchShow: (showId: string) => Promise<TeeviShow>
  fetchEpisodes: (showId: string, season: number) => Promise<TeeviShowEpisode[]>
}
```

### fetchShowsByQuery

```typescript
fetchShowsByQuery: (query: string) => Promise<TeeviShowEntry[]>
```

Searches for movies and TV series matching `query`.

| Parameter | Type     | Required | Description         |
| :-------- | :------- | :------- | :------------------ |
| `query`   | `string` | Yes      | User search string. |

- **Returns**: `Promise<TeeviShowEntry[]>` — ordered array of lightweight search results.
- **Errors and edge cases**: Return `[]` when no shows match the query. Throw an `Error` on network failure, non-OK HTTP status, or malformed upstream response.

### fetchShow

```typescript
fetchShow: (showId: string) => Promise<TeeviShow>
```

Retrieves full metadata for a single movie or series.

| Parameter | Type     | Required | Description                                            |
| :-------- | :------- | :------- | :----------------------------------------------------- |
| `showId`  | `string` | Yes      | Unique show identifier (matching `TeeviShowEntry.id`). |

- **Returns**: `Promise<TeeviShow>` — detailed show object.
- **Errors and edge cases**: Throw an `Error` if the show does not exist or cannot be loaded (the host expects a non-null `TeeviShow`). Format `releaseDate` as `yyyy-MM-dd` and `duration` in seconds. Populate `seasons` only when `kind === "series"`.

### fetchEpisodes

```typescript
fetchEpisodes: (showId: string, season: number) => Promise<TeeviShowEpisode[]>
```

Retrieves episodes for a specific show and season number.

| Parameter | Type     | Required | Description                               |
| :-------- | :------- | :------- | :---------------------------------------- |
| `showId`  | `string` | Yes      | Unique show identifier (`TeeviShow.id`).  |
| `season`  | `number` | Yes      | Season number (`TeeviShowSeason.number`). |

- **Returns**: `Promise<TeeviShowEpisode[]>` — array of episodes in the season.
- **Errors and edge cases**: Return `[]` if the season contains no episodes. Specify `duration` in seconds when available.

### Example

```typescript
import type {
  TeeviMetadataExtension,
  TeeviShow,
  TeeviShowEntry,
  TeeviShowEpisode,
} from "@teeviapp/core"

const metadataExtension = {
  fetchShowsByQuery: async (query: string): Promise<TeeviShowEntry[]> => {
    if (query.trim().length === 0) {
      return []
    }
    return [
      {
        kind: "series",
        id: "show-101",
        title: "Signal Lost",
        language: "en",
        languages: ["en", "it"],
        posterURL: "https://cdn.example.com/posters/101.jpg",
        year: 2025,
      },
    ]
  },

  fetchShow: async (showId: string): Promise<TeeviShow> => {
    if (showId !== "show-101") {
      throw new Error(`Show not found: ${showId}`)
    }
    return {
      kind: "series",
      id: "show-101",
      title: "Signal Lost",
      language: "en",
      languages: ["en", "it"],
      posterURL: "https://cdn.example.com/posters/101.jpg",
      overview: "A deep-space crew decodes a repeating broadcast.",
      releaseDate: "2025-03-14",
      duration: 2880,
      genres: ["Sci-Fi", "Drama"],
      seasons: [{ number: 1, name: "Season 1" }],
      rating: 8.4,
      status: "airing",
    }
  },

  fetchEpisodes: async (
    showId: string,
    season: number
  ): Promise<TeeviShowEpisode[]> => {
    if (showId !== "show-101" || season !== 1) {
      return []
    }
    return [
      {
        id: "ep-101-1",
        number: 1,
        title: "Carrier Wave",
        overview: "The station picks up an anomalous pulse.",
        duration: 2880,
        isFiller: false,
        languages: ["en", "it"],
      },
    ]
  },
} satisfies TeeviMetadataExtension

export default metadataExtension

// Input: fetchShowsByQuery("Signal") -> [{ kind: "series", id: "show-101", title: "Signal Lost", ... }]
// Input: fetchShow("show-101") -> TeeviShow with releaseDate "2025-03-14" and duration 2880
// Input: fetchEpisodes("show-101", 1) -> [{ id: "ep-101-1", number: 1, title: "Carrier Wave", ... }]
```

## TeeviVideoExtension

Extends `TeeviMetadataExtension` with stream resolution for movies and TV episodes.

```typescript
export type TeeviVideoExtension = TeeviMetadataExtension & {
  fetchVideoAssets: (mediaId: string) => Promise<TeeviVideoAsset[]>
}
```

### fetchVideoAssets

```typescript
fetchVideoAssets: (mediaId: string) => Promise<TeeviVideoAsset[]>
```

Retrieves playable video assets ordered by preference.

| Parameter | Type     | Required | Description                                                                                                                      |
| :-------- | :------- | :------- | :------------------------------------------------------------------------------------------------------------------------------- |
| `mediaId` | `string` | Yes      | For a movie (`kind: "movie"`), the movie's `TeeviShow.id`. For a series (`kind: "series"`), the episode's `TeeviShowEpisode.id`. |

- **Returns**: `Promise<TeeviVideoAsset[]>` — ordered array of video assets.
- **Errors and edge cases**: Return `[]` if no playable streams exist for `mediaId`. Throw an `Error` on request failures or invalid upstream responses. Order fallback mirrors from highest preference to lowest preference within the same version.

### Grouping Rules: Selectable Versions vs. Fallback Mirrors

Teevi groups returned `TeeviVideoAsset` items by the tuple `(language, hardsubLanguage, label)`. Values are whitespace-trimmed and compared case-insensitively; omitted (`undefined`) values match other omitted values.

| Condition                                                                  | Result in Player                                                                                                                                              |
| :------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Same `(language, hardsubLanguage, label)`, different `server` and/or `url` | Grouped as **fallback mirrors** of the same version. Tried sequentially in array order if playback fails. Duplicate URLs within the same version are ignored. |
| Different `language`, `hardsubLanguage`, or `label`                        | Exposed as **separate user-selectable versions** in the player.                                                                                               |
| Soft/embedded subtitle tracks inside HLS or MP4                            | Omit `hardsubLanguage` (set only for burned-in hardcoded subtitles).                                                                                          |

### Example

```typescript
import type {
  TeeviShow,
  TeeviShowEntry,
  TeeviShowEpisode,
  TeeviVideoAsset,
  TeeviVideoExtension,
} from "@teeviapp/core"

export default {
  fetchShowsByQuery: async (query: string): Promise<TeeviShowEntry[]> => {
    const response = await fetch(
      `https://api.example.com/search?q=${encodeURIComponent(query)}`
    )
    if (!response.ok) {
      throw new Error(`Search failed: HTTP ${response.status}`)
    }
    return (await response.json()) as TeeviShowEntry[]
  },

  fetchShow: async (showId: string): Promise<TeeviShow> => {
    const response = await fetch(
      `https://api.example.com/shows/${encodeURIComponent(showId)}`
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
      `https://api.example.com/shows/${encodeURIComponent(showId)}/seasons/${season}`
    )
    if (!response.ok) {
      return []
    }
    return (await response.json()) as TeeviShowEpisode[]
  },

  fetchVideoAssets: async (mediaId: string): Promise<TeeviVideoAsset[]> => {
    const encoded = encodeURIComponent(mediaId)
    return [
      // Version 1: Japanese audio + Italian hardsub (2 fallback mirrors)
      {
        url: `https://cdn-a.example.com/${encoded}-ja-sub-it.m3u8`,
        headers: { Referer: "https://player.example.com/" },
        language: "ja",
        hardsubLanguage: "it",
        server: "Server 1",
      },
      {
        url: `https://cdn-b.example.com/${encoded}-ja-sub-it.m3u8`,
        headers: { Referer: "https://player.example.com/" },
        language: "ja",
        hardsubLanguage: "it",
        server: "Server 2",
      },
      // Version 2: Italian audio (separate selectable version)
      {
        url: `https://cdn-a.example.com/${encoded}-it.m3u8`,
        language: "it",
        server: "Server 1",
      },
      // Version 3: Same audio/hardsub tuple with distinct edition label
      {
        url: `https://cdn-a.example.com/${encoded}-ja-sub-it-uncut.m3u8`,
        language: "ja",
        hardsubLanguage: "it",
        label: "Uncensored",
        server: "Server 1",
      },
    ]
  },
} satisfies TeeviVideoExtension

// Output groups into 3 selectable versions:
// 1. (ja, it, undefined) -> [Server 1, Server 2]
// 2. (it, undefined, undefined) -> [Server 1]
// 3. (ja, it, "Uncensored") -> [Server 1]
```

## TeeviFeedExtension

Extends `TeeviMetadataExtension` with home-screen collections and trending shows.

```typescript
export type TeeviFeedExtension = TeeviMetadataExtension & {
  fetchFeedCollections: () => Promise<TeeviFeedCollection[]>
  fetchTrendingShows: () => Promise<TeeviShow[]>
}
```

### fetchFeedCollections

```typescript
fetchFeedCollections: () => Promise<TeeviFeedCollection[]>
```

Retrieves categorized collections for the discovery feed.

- **Parameters**: None.
- **Returns**: `Promise<TeeviFeedCollection[]>` — each collection contains `shows: TeeviShowEntry[]` (lightweight entries).
- **Errors and edge cases**: Return `[]` if no collections are available. Throw an `Error` on network/API failure. Use only valid `TeeviFeedCategory` values (`"new"`, `"hot"`, `"recommended"`, `"movies"`, `"series"`).

### fetchTrendingShows

```typescript
fetchTrendingShows: () => Promise<TeeviShow[]>
```

Retrieves trending shows as full detail objects.

- **Parameters**: None.
- **Returns**: `Promise<TeeviShow[]>` — array of full `TeeviShow` objects (not `TeeviShowEntry[]`).
- **Errors and edge cases**: Return `[]` if no trending shows are available. Throw an `Error` on network/API failure.

### Example

```typescript
import type {
  TeeviFeedCollection,
  TeeviFeedExtension,
  TeeviShow,
  TeeviShowEntry,
  TeeviShowEpisode,
} from "@teeviapp/core"

const sampleShow: TeeviShow = {
  kind: "movie",
  id: "movie-42",
  title: "Night Orbit",
  language: "en",
  languages: ["en"],
  posterURL: "https://cdn.example.com/posters/42.jpg",
  backdropURL: "https://cdn.example.com/backdrops/42.jpg",
  overview: "An orbital maintenance crew races to avoid debris.",
  releaseDate: "2026-01-20",
  duration: 6420,
  genres: ["Sci-Fi", "Thriller"],
  rating: 7.9,
}

export default {
  fetchShowsByQuery: async (query: string): Promise<TeeviShowEntry[]> => {
    const normalized = query.trim().toLowerCase()
    if (!sampleShow.title.toLowerCase().includes(normalized)) {
      return []
    }
    return [
      {
        kind: sampleShow.kind,
        id: sampleShow.id,
        title: sampleShow.title,
        language: sampleShow.language,
        languages: sampleShow.languages,
        posterURL: sampleShow.posterURL,
        year: 2026,
      },
    ]
  },

  fetchShow: async (showId: string): Promise<TeeviShow> => {
    if (showId !== sampleShow.id) {
      throw new Error(`Show not found: ${showId}`)
    }
    return sampleShow
  },

  fetchEpisodes: async (
    _showId: string,
    _season: number
  ): Promise<TeeviShowEpisode[]> => {
    return []
  },

  fetchFeedCollections: async (): Promise<TeeviFeedCollection[]> => {
    return [
      {
        id: "new-releases",
        name: "New Releases",
        category: "new",
        shows: [
          {
            kind: "movie",
            id: "movie-42",
            title: "Night Orbit",
            posterURL: "https://cdn.example.com/posters/42.jpg",
            year: 2026,
          },
        ],
      },
    ]
  },

  fetchTrendingShows: async (): Promise<TeeviShow[]> => {
    return [sampleShow]
  },
} satisfies TeeviFeedExtension
```

## TeeviLiveExtension

Provides live TV channels, scheduled events, EPG programs, and live stream assets. Does not extend `TeeviMetadataExtension`.

```typescript
export type TeeviLiveExtension = {
  fetchLiveChannels: () => Promise<TeeviLiveChannel[]>
  fetchChannelPrograms: (
    startDate?: string,
    endDate?: string
  ) => Promise<TeeviLiveProgram[]>
  fetchLiveVideoAsset: (channelId: string) => Promise<TeeviVideoAsset | null>
}
```

### fetchLiveChannels

```typescript
fetchLiveChannels: () => Promise<TeeviLiveChannel[]>
```

Retrieves all available live channels and events.

- **Parameters**: None.
- **Returns**: `Promise<TeeviLiveChannel[]>`.
- **Errors and edge cases**: Return `[]` if no channels or events are currently available. Throw an `Error` on request failure.

### fetchChannelPrograms

```typescript
fetchChannelPrograms: (startDate?: string, endDate?: string) =>
  Promise<TeeviLiveProgram[]>
```

Retrieves EPG programs optionally filtered by a time range.

| Parameter   | Type     | Required | Description                                              |
| :---------- | :------- | :------- | :------------------------------------------------------- |
| `startDate` | `string` | No       | Optional ISO 8601 start date filter. May be `undefined`. |
| `endDate`   | `string` | No       | Optional ISO 8601 end date filter. May be `undefined`.   |

- **Returns**: `Promise<TeeviLiveProgram[]>`.
- **Errors and edge cases**: Always format returned `TeeviLiveProgram.startDate` and `TeeviLiveProgram.endDate` in UTC as `YYYY-MM-DDThh:mm:ssZ` (for example, `"2026-12-30T20:00:00Z"`). Return `[]` when no schedule data exists for the requested range.

### fetchLiveVideoAsset

```typescript
fetchLiveVideoAsset: (channelId: string) => Promise<TeeviVideoAsset | null>
```

Retrieves the playable video asset for a live channel or event.

| Parameter   | Type     | Required | Description                                        |
| :---------- | :------- | :------- | :------------------------------------------------- |
| `channelId` | `string` | Yes      | Unique channel identifier (`TeeviLiveChannel.id`). |

- **Returns**: `Promise<TeeviVideoAsset | null>` — the active stream asset, or `null` when the channel is offline or has no playable stream.
- **Errors and edge cases**: Return `null` (do not throw) when a valid channel is not currently live. Throw an `Error` only for unexpected network or authentication failures.

### Example

```typescript
import type {
  TeeviLiveChannel,
  TeeviLiveExtension,
  TeeviLiveProgram,
  TeeviVideoAsset,
} from "@teeviapp/core"

export default {
  fetchLiveChannels: async (): Promise<TeeviLiveChannel[]> => {
    return [
      {
        id: "ch-news-1",
        name: "World News 24",
        type: "channel",
        logoURL: "https://cdn.example.com/logos/news24.png",
        category: "News",
        language: "en",
        geoblocked: false,
      },
    ]
  },

  fetchChannelPrograms: async (
    startDate?: string,
    endDate?: string
  ): Promise<TeeviLiveProgram[]> => {
    const programs: TeeviLiveProgram[] = [
      {
        id: "prog-1",
        channelId: "ch-news-1",
        title: "Evening Report",
        description: "Global headlines and analysis.",
        startDate: "2026-12-30T19:00:00Z",
        endDate: "2026-12-30T20:00:00Z",
      },
    ]

    return programs.filter((program) => {
      if (startDate && program.endDate < startDate) return false
      if (endDate && program.startDate > endDate) return false
      return true
    })
  },

  fetchLiveVideoAsset: async (
    channelId: string
  ): Promise<TeeviVideoAsset | null> => {
    if (channelId !== "ch-news-1") {
      return null
    }
    return {
      url: "https://live.example.com/news24/index.m3u8",
      language: "en",
    }
  },
} satisfies TeeviLiveExtension

// Input: fetchLiveVideoAsset("ch-offline") -> null
// Input: fetchLiveVideoAsset("ch-news-1") -> { url: "https://live.example.com/news24/index.m3u8", language: "en" }
```

## TeeviAuthExtension

Integrates host-managed authentication and Keychain-backed session persistence. Requires `capabilities: ["auth"]` and an `auth` configuration (`required` + non-empty `methods`) in `vite.config.ts`.

> [!NOTE]
> `TeeviAuthExtension` and `Teevi.auth` (`getSession`, `refreshSession`, `invalidateSession`) are part of the `@teeviapp/core` and `@teeviapp/vite` SDK contract; host runtime support for session storage is still pending.

```typescript
export type TeeviOAuthCallback = {
  code: string
  redirectURL: string
  codeVerifier?: string
}

export type TeeviAuthResult<
  TSecrets extends Record<string, string> = Record<string, string>,
> =
  | { status: "authenticated"; session: TeeviSession<TSecrets> }
  | { status: "rejected"; message?: string }

export type TeeviAuthRefreshResult<
  TSecrets extends Record<string, string> = Record<string, string>,
> =
  | { status: "refreshed"; session: TeeviSession<TSecrets> }
  | { status: "expired"; reason?: string }

export type TeeviAuthExtension<
  TSecrets extends Record<string, string> = Record<string, string>,
> = {
  auth: TeeviAuthHandler<TSecrets>
}
```

`TeeviAuthHandler` requires **at least one** sign-in handler (`signInWithCredentials` and/or `signInWithOAuth`) and supports optional lifecycle hooks (`refreshSession`, `signOut`).

### auth.signInWithCredentials

```typescript
signInWithCredentials: (credentials: Record<string, string>) =>
  Promise<TeeviAuthResult<TSecrets>>
```

Signs in a user with field values collected from the host UI for a `type: "credentials"` method (covers username/password, server URL, and API token forms).

| Parameter     | Type                     | Required | Description                                                               |
| :------------ | :----------------------- | :------- | :------------------------------------------------------------------------ |
| `credentials` | `Record<string, string>` | Yes      | Key-value map keyed by `fields[].id` defined on the `credentials` method. |

- **Returns**: `Promise<TeeviAuthResult<TSecrets>>`:
  - `{ status: "authenticated", session }` — the host persists `session.secrets` securely in Keychain and caches `session.account` / `session.expiresAt` for UI and proactive refresh. Raw form values are discarded after the call.
  - `{ status: "rejected", message? }` — domain-level auth rejection (wrong password, invalid API token, inactive subscription). Shown in the sign-in UI.
- **Errors and edge cases**: Throw an `Error` only for unexpected or transient failures (network errors, timeouts, 5xx responses). Set `session.expiresAt` in epoch milliseconds (`Date.now() + expiresInSeconds * 1000`).

### auth.signInWithOAuth

```typescript
signInWithOAuth: (callback: TeeviOAuthCallback) =>
  Promise<TeeviAuthResult<TSecrets>>
```

Exchanges an authorization code obtained from the host browser flow (e.g., `ASWebAuthenticationSession`) for a `TeeviSession`. The host verifies `state` and, when `pkce` is enabled (default `true`), generates and passes `codeVerifier`.

| Parameter               | Type     | Required | Description                                                      |
| :---------------------- | :------- | :------- | :--------------------------------------------------------------- |
| `callback.code`         | `string` | Yes      | Authorization code returned by the OAuth provider.               |
| `callback.redirectURL`  | `string` | Yes      | Exact redirect URL used during the authorization request.        |
| `callback.codeVerifier` | `string` | No       | PKCE S256 code verifier generated by the host when `pkce: true`. |

- **Returns**: `Promise<TeeviAuthResult<TSecrets>>` (`"authenticated"` or `"rejected"`).
- **Errors and edge cases**: Throw an `Error` only on transient network/server failures.

### auth.refreshSession

```typescript
refreshSession?: (
  session: TeeviSession<TSecrets>
) => Promise<TeeviAuthRefreshResult<TSecrets>>
```

Optional hook called by the host with **single-flight guarantees** shortly before `session.expiresAt` (proactive refresh, e.g. ~60 seconds before expiry) or on demand when the extension invokes `Teevi.auth?.refreshSession()` after an HTTP 401.

| Parameter | Type                     | Required | Description                                     |
| :-------- | :----------------------- | :------- | :---------------------------------------------- |
| `session` | `TeeviSession<TSecrets>` | Yes      | Current persisted session containing `secrets`. |

- **Returns**: `Promise<TeeviAuthRefreshResult<TSecrets>>`:
  - `{ status: "refreshed", session }` — host updates the persisted session.
  - `{ status: "expired", reason? }` — session cannot be refreshed; host clears secrets and marks the extension as needing sign-in.
- **Errors and edge cases**: Throw an `Error` only for transient failures (network/timeout/5xx) so the host preserves the existing session. Always use the `session` argument directly and **do not call `Teevi.auth`** inside `refreshSession` (it is omitted inside auth hooks to prevent re-entrancy).

### auth.signOut

```typescript
signOut?: (session: TeeviSession<TSecrets>) => Promise<void>
```

Optional best-effort hook to revoke the active session on the remote server. The host always clears the local session even if this method throws.

| Parameter | Type                     | Required | Description                   |
| :-------- | :----------------------- | :------- | :---------------------------- |
| `session` | `TeeviSession<TSecrets>` | Yes      | The session being signed out. |

- **Returns**: `Promise<void>`.

### Examples

Credentials + refresh + sign-out:

```typescript
import type { TeeviAuthExtension } from "@teeviapp/core"

type AuthSecrets = {
  accessToken: string
  refreshToken: string
}

type AuthApiResponse = {
  accessToken: string
  refreshToken: string
  expiresIn: number
  username: string
  email?: string
}

export default {
  auth: {
    signInWithCredentials: async (credentials) => {
      const response = await fetch("https://api.example.com/auth/login", {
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
      const data = (await response.json()) as AuthApiResponse
      return {
        status: "authenticated",
        session: {
          secrets: {
            accessToken: data.accessToken,
            refreshToken: data.refreshToken,
          },
          expiresAt: Date.now() + data.expiresIn * 1000,
          account: {
            username: data.username,
            email: data.email,
          },
        },
      }
    },

    refreshSession: async (session) => {
      const response = await fetch("https://api.example.com/auth/refresh", {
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
      const data = (await response.json()) as AuthApiResponse
      return {
        status: "refreshed",
        session: {
          secrets: {
            accessToken: data.accessToken,
            refreshToken: data.refreshToken,
          },
          expiresAt: Date.now() + data.expiresIn * 1000,
          account: session.account,
        },
      }
    },

    signOut: async (session) => {
      await fetch("https://api.example.com/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.secrets.accessToken}` },
      })
    },
  },
} satisfies TeeviAuthExtension<AuthSecrets>
```

OAuth 2.0 Authorization Code exchange:

```typescript
import type { TeeviAuthExtension } from "@teeviapp/core"

type OAuthSecrets = {
  accessToken: string
  refreshToken: string
}

export default {
  auth: {
    signInWithOAuth: async ({ code, redirectURL, codeVerifier }) => {
      const response = await fetch("https://api.example.com/oauth/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grant_type: "authorization_code",
          client_id: "your-client-id",
          code,
          redirect_uri: redirectURL,
          ...(codeVerifier ? { code_verifier: codeVerifier } : {}),
        }),
      })
      if (response.status === 400 || response.status === 401) {
        return { status: "rejected", message: "Authorization was rejected." }
      }
      if (!response.ok) {
        throw new Error(`OAuth token exchange failed: HTTP ${response.status}`)
      }
      const data = (await response.json()) as {
        access_token: string
        refresh_token: string
        expires_in: number
      }
      return {
        status: "authenticated",
        session: {
          secrets: {
            accessToken: data.access_token,
            refreshToken: data.refresh_token,
          },
          expiresAt: Date.now() + data.expires_in * 1000,
        },
      }
    },
  },
} satisfies TeeviAuthExtension<OAuthSecrets>
```

## What NOT to Do

- **Do not omit `TeeviMetadataExtension` methods when implementing `TeeviVideoExtension` or `TeeviFeedExtension`.** Both interfaces extend `TeeviMetadataExtension` and require `fetchShowsByQuery`, `fetchShow`, and `fetchEpisodes`.
- **Do not confuse `mediaId` for movies vs. TV series.** In `fetchVideoAssets(mediaId)`, pass `TeeviShow.id` for movies and `TeeviShowEpisode.id` for TV episodes.
- **Do not set `hardsubLanguage` for soft/embedded subtitle tracks.** Reserve `hardsubLanguage` strictly for burned-in subtitles; omit it for selectable HLS/MP4 subtitle tracks.
- **Do not use `server` to distinguish different audio languages or editions.** Assets sharing `(language, hardsubLanguage, label)` are treated as fallback mirrors of the same version regardless of `server`. Use `language`, `hardsubLanguage`, or `label` to create selectable versions.
- **Do not throw an error in `fetchLiveVideoAsset` when a channel is offline.** Return `null` when a channel is not currently live or has no playable stream.
- **Do not mix named exports with `export default` in the entry file.** Export only the extension object via `export default`.
