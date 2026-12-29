# Extensions API Reference

This document specifies every capability interface exported by `@teeviapp/core`, including exact TypeScript signatures, parameter and return tables, edge cases, and complete examples.

All types in `@teeviapp/core` are exported as types only (`export type *`). Always import them with `import type`.

## Capabilities Overview

| Capability ID (`vite.config.ts`) | TypeScript Interface     | Extends                  | Required Methods                                                                                | Optional Methods           |
| :------------------------------- | :----------------------- | :----------------------- | :---------------------------------------------------------------------------------------------- | :------------------------- |
| `"metadata"`                     | `TeeviMetadataExtension` | —                        | `fetchShowsByQuery`, `fetchShow`, `fetchEpisodes`                                               | —                          |
| `"video"`                        | `TeeviVideoExtension`    | `TeeviMetadataExtension` | `fetchShowsByQuery`, `fetchShow`, `fetchEpisodes`, `fetchVideoAssets`                           | —                          |
| `"feed"`                         | `TeeviFeedExtension`     | `TeeviMetadataExtension` | `fetchShowsByQuery`, `fetchShow`, `fetchEpisodes`, `fetchFeedCollections`, `fetchTrendingShows` | —                          |
| `"live"`                         | `TeeviLiveExtension`     | —                        | `fetchLiveChannels`, `fetchChannelPrograms`, `fetchLiveVideoAsset`                              | —                          |
| `"auth"`                         | `TeeviAuthExtension`     | —                        | `login`                                                                                         | `logout`, `refreshSession` |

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

Integrates platform-managed authentication and session persistence. Requires `capabilities: ["auth"]` and a non-empty `credentials` array in `vite.config.ts`.

> [!NOTE]
> `TeeviAuthExtension` and `Teevi.getSession` / `Teevi.setSession` / `Teevi.clearSession` are part of the `@teeviapp/core` and `@teeviapp/vite` SDK contract; host runtime support for session storage is still pending.

```typescript
export type TeeviAuthExtension = {
  login: (credentials: Record<string, string>) => Promise<TeeviSession>
  logout?: () => Promise<void>
  refreshSession?: (session: TeeviSession) => Promise<TeeviSession>
}
```

### login

```typescript
login: (credentials: Record<string, string>) => Promise<TeeviSession>
```

Authenticates a user using values collected from the client UI.

| Parameter     | Type                     | Required | Description                                                            |
| :------------ | :----------------------- | :------- | :--------------------------------------------------------------------- |
| `credentials` | `Record<string, string>` | Yes      | Key-value map keyed by `credentials[].id` defined in `vite.config.ts`. |

- **Returns**: `Promise<TeeviSession>` — the host persists the returned session securely.
- **Errors and edge cases**: Throw an `Error` with a clear user-facing message when credentials are invalid or authentication fails. Set `expiresAt` in epoch milliseconds (`Date.now() + expiresInSeconds * 1000`).

### logout

```typescript
logout?: () => Promise<void>
```

Optional hook to invalidate the active session on the remote server.

- **Parameters**: None.
- **Returns**: `Promise<void>`.
- **Errors and edge cases**: Read the current session with `await Teevi.getSession()` if the remote API requires a bearer token or refresh token to revoke access.

### refreshSession

```typescript
refreshSession?: (session: TeeviSession) => Promise<TeeviSession>
```

Optional hook called automatically by the Teevi platform before `session.expiresAt`.

| Parameter | Type           | Required | Description                                                                   |
| :-------- | :------------- | :------- | :---------------------------------------------------------------------------- |
| `session` | `TeeviSession` | Yes      | Current persisted session containing `refreshToken` (if previously returned). |

- **Returns**: `Promise<TeeviSession>` — replacement session object persisted by the host.
- **Errors and edge cases**: Throw an `Error` if `session.refreshToken` is missing or rejected by the upstream API so the host can clear the session and prompt the user to log in again.

### Example

```typescript
import type { TeeviAuthExtension, TeeviSession } from "@teeviapp/core"

type AuthApiResponse = {
  accessToken: string
  refreshToken: string
  expiresIn: number
  username: string
  email?: string
}

export default {
  login: async (credentials: Record<string, string>): Promise<TeeviSession> => {
    const response = await fetch("https://api.example.com/auth/login", {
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
    const data = (await response.json()) as AuthApiResponse
    return {
      token: data.accessToken,
      refreshToken: data.refreshToken,
      expiresAt: Date.now() + data.expiresIn * 1000,
      user: {
        username: data.username,
        email: data.email,
      },
    }
  },

  refreshSession: async (session: TeeviSession): Promise<TeeviSession> => {
    if (!session.refreshToken) {
      throw new Error("Missing refresh token")
    }
    const response = await fetch("https://api.example.com/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    })
    if (!response.ok) {
      throw new Error("Session refresh failed")
    }
    const data = (await response.json()) as AuthApiResponse
    return {
      token: data.accessToken,
      refreshToken: data.refreshToken,
      expiresAt: Date.now() + data.expiresIn * 1000,
      user: session.user,
    }
  },

  logout: async (): Promise<void> => {
    const session = await Teevi.getSession()
    if (!session) {
      return
    }
    await fetch("https://api.example.com/auth/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${session.token}` },
    })
  },
} satisfies TeeviAuthExtension
```

## What NOT to Do

- **Do not omit `TeeviMetadataExtension` methods when implementing `TeeviVideoExtension` or `TeeviFeedExtension`.** Both interfaces extend `TeeviMetadataExtension` and require `fetchShowsByQuery`, `fetchShow`, and `fetchEpisodes`.
- **Do not confuse `mediaId` for movies vs. TV series.** In `fetchVideoAssets(mediaId)`, pass `TeeviShow.id` for movies and `TeeviShowEpisode.id` for TV episodes.
- **Do not set `hardsubLanguage` for soft/embedded subtitle tracks.** Reserve `hardsubLanguage` strictly for burned-in subtitles; omit it for selectable HLS/MP4 subtitle tracks.
- **Do not use `server` to distinguish different audio languages or editions.** Assets sharing `(language, hardsubLanguage, label)` are treated as fallback mirrors of the same version regardless of `server`. Use `language`, `hardsubLanguage`, or `label` to create selectable versions.
- **Do not throw an error in `fetchLiveVideoAsset` when a channel is offline.** Return `null` when a channel is not currently live or has no playable stream.
- **Do not mix named exports with `export default` in the entry file.** Export only the extension object via `export default`.
