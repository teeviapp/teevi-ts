# Extensions API Reference

Specifies every capability interface exported by `@teeviapp/core` (`export type *` — always import with `import type`).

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

- **`fetchShowsByQuery(query)`**: Return `[]` when no shows match; throw `Error` on request/upstream failure.
- **`fetchShow(showId)`**: Throw `Error` if not found (host expects a non-null `TeeviShow`). Format `releaseDate` as `yyyy-MM-dd`, `duration` in seconds, and populate `seasons` only when `kind === "series"`.
- **`fetchEpisodes(showId, season)`**: Return `[]` if the season has no episodes.

```typescript
import type {
  TeeviMetadataExtension,
  TeeviShow,
  TeeviShowEntry,
  TeeviShowEpisode,
} from "@teeviapp/core"

export default {
  fetchShowsByQuery: async (query): Promise<TeeviShowEntry[]> => {
    if (!query.trim()) return []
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

  fetchShow: async (showId): Promise<TeeviShow> => {
    if (showId !== "show-101") throw new Error(`Show not found: ${showId}`)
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

  fetchEpisodes: async (showId, season): Promise<TeeviShowEpisode[]> => {
    if (showId !== "show-101" || season !== 1) return []
    return [
      {
        id: "ep-101-1",
        number: 1,
        title: "Carrier Wave",
        duration: 2880,
        isFiller: false,
        languages: ["en", "it"],
      },
    ]
  },
} satisfies TeeviMetadataExtension
```

## TeeviVideoExtension

Extends `TeeviMetadataExtension` with stream resolution for movies (`mediaId = TeeviShow.id`) and TV episodes (`mediaId = TeeviShowEpisode.id`).

```typescript
export type TeeviVideoExtension = TeeviMetadataExtension & {
  fetchVideoAssets: (mediaId: string) => Promise<TeeviVideoAsset[]>
}
```

- Return `[]` if no playable streams exist; order fallback mirrors from highest to lowest preference.

### Grouping Rules: Selectable Versions vs. Fallback Mirrors

Teevi groups returned `TeeviVideoAsset` items by `(language, hardsubLanguage, label)` (trimmed, case-insensitive; omitted values match other omitted values):

| Condition                                                                  | Result in Player                                                                                                                     |
| :------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------- |
| Same `(language, hardsubLanguage, label)`, different `server` and/or `url` | Grouped as **fallback mirrors** of the same version, tried sequentially in array order. Duplicate URLs within a version are ignored. |
| Different `language`, `hardsubLanguage`, or `label`                        | Exposed as **separate user-selectable versions** in the player.                                                                      |
| Soft/embedded subtitle tracks inside HLS or MP4                            | Omit `hardsubLanguage` (set only for burned-in hardcoded subtitles).                                                                 |

```typescript
// Example fetchVideoAssets returning 3 selectable versions:
// 1. (ja, it, undefined) -> [Server 1, Server 2]
// 2. (it, undefined, undefined) -> [Server 1]
// 3. (ja, it, "Uncensored") -> [Server 1]
const fetchVideoAssets = async (
  mediaId: string
): Promise<TeeviVideoAsset[]> => {
  const id = encodeURIComponent(mediaId)
  return [
    {
      url: `https://cdn-a.example.com/${id}-ja-sub-it.m3u8`,
      headers: { Referer: "https://player.example.com/" },
      language: "ja",
      hardsubLanguage: "it",
      server: "Server 1",
    },
    {
      url: `https://cdn-b.example.com/${id}-ja-sub-it.m3u8`,
      headers: { Referer: "https://player.example.com/" },
      language: "ja",
      hardsubLanguage: "it",
      server: "Server 2",
    },
    {
      url: `https://cdn-a.example.com/${id}-it.m3u8`,
      language: "it",
      server: "Server 1",
    },
    {
      url: `https://cdn-a.example.com/${id}-ja-sub-it-uncut.m3u8`,
      language: "ja",
      hardsubLanguage: "it",
      label: "Uncensored",
      server: "Server 1",
    },
  ]
}
```

## TeeviFeedExtension

Extends `TeeviMetadataExtension` with home-screen collections and trending shows.

```typescript
export type TeeviFeedExtension = TeeviMetadataExtension & {
  fetchFeedCollections: () => Promise<TeeviFeedCollection[]>
  fetchTrendingShows: () => Promise<TeeviShow[]>
}
```

- **`fetchFeedCollections()`**: Each collection holds lightweight `TeeviShowEntry[]` and an optional `TeeviFeedCategory` (`"new" | "hot" | "recommended" | "movies" | "series"`).
- **`fetchTrendingShows()`**: Returns full `TeeviShow[]` objects (not `TeeviShowEntry[]`).

## TeeviLiveExtension

Provides live TV channels, scheduled events, EPG programs, and live stream assets. Does **not** extend `TeeviMetadataExtension`.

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

- **`fetchChannelPrograms(startDate?, endDate?)`**: Both filters are optional ISO 8601 strings. Format returned `startDate`/`endDate` in strict UTC `YYYY-MM-DDThh:mm:ssZ`.
- **`fetchLiveVideoAsset(channelId)`**: Return `null` (do **not** throw) when a valid channel is offline or has no playable stream.

```typescript
import type {
  TeeviLiveChannel,
  TeeviLiveExtension,
  TeeviLiveProgram,
  TeeviVideoAsset,
} from "@teeviapp/core"

export default {
  fetchLiveChannels: async (): Promise<TeeviLiveChannel[]> => [
    {
      id: "ch-news-1",
      name: "World News 24",
      type: "channel",
      logoURL: "https://cdn.example.com/logos/news24.png",
      category: "News",
      language: "en",
      geoblocked: false,
    },
  ],

  fetchChannelPrograms: async (
    startDate,
    endDate
  ): Promise<TeeviLiveProgram[]> => {
    const programs: TeeviLiveProgram[] = [
      {
        id: "prog-1",
        channelId: "ch-news-1",
        title: "Evening Report",
        startDate: "2026-12-30T19:00:00Z",
        endDate: "2026-12-30T20:00:00Z",
      },
    ]
    return programs.filter(
      (p) =>
        (!startDate || p.endDate >= startDate) &&
        (!endDate || p.startDate <= endDate)
    )
  },

  fetchLiveVideoAsset: async (channelId): Promise<TeeviVideoAsset | null> =>
    channelId === "ch-news-1"
      ? { url: "https://live.example.com/news24/index.m3u8", language: "en" }
      : null,
} satisfies TeeviLiveExtension
```

## TeeviAuthExtension

Integrates host-managed authentication and Keychain-backed session persistence. Requires `"auth"` in `capabilities` and a valid `auth` block in `vite.config.ts`.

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

`TeeviAuthHandler` requires **at least one** sign-in handler (`signInWithCredentials` and/or `signInWithOAuth`) plus optional lifecycle hooks (`refreshSession`, `signOut`):

- **`auth.signInWithCredentials(credentials)`**: Receives a map keyed by `fields[].id`. Return `{ status: "authenticated", session }` (with `expiresAt` in epoch ms) or `{ status: "rejected", message? }`. Throw `Error` only for transient failures (network/5xx). Raw form values are discarded by the host.
- **`auth.signInWithOAuth({ code, redirectURL, codeVerifier })`**: Exchanges the authorization code from the host browser session (`ASWebAuthenticationSession`). The host handles `state` verification and PKCE S256 generation when `pkce: true`.
- **`auth.refreshSession?(session)`**: Invoked with single-flight guarantees before `expiresAt` or on `Teevi.auth?.refreshSession()`. Return `{ status: "refreshed", session }` or `{ status: "expired", reason? }`. Throw only on transient errors so the host preserves the session. **Never call `Teevi.auth`** inside this hook.
- **`auth.signOut?(session)`**: Best-effort remote revocation; the host always clears the local session even if this throws.

### Examples

Credentials + refresh + sign-out:

```typescript
import type { TeeviAuthExtension } from "@teeviapp/core"

type AuthSecrets = { accessToken: string; refreshToken: string }

type AuthApiResponse = {
  accessToken: string
  refreshToken: string
  expiresIn: number
  username: string
}

export default {
  auth: {
    signInWithCredentials: async (credentials) => {
      const res = await fetch("https://api.example.com/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: credentials.username,
          password: credentials.password,
        }),
      })
      if (res.status === 401 || res.status === 403) {
        return { status: "rejected", message: "Invalid username or password." }
      }
      if (!res.ok) throw new Error(`Sign-in failed: HTTP ${res.status}`)
      const data = (await res.json()) as AuthApiResponse
      return {
        status: "authenticated",
        session: {
          secrets: {
            accessToken: data.accessToken,
            refreshToken: data.refreshToken,
          },
          expiresAt: Date.now() + data.expiresIn * 1000,
          account: { username: data.username },
        },
      }
    },

    refreshSession: async (session) => {
      const res = await fetch("https://api.example.com/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: session.secrets.refreshToken }),
      })
      if (res.status === 401 || res.status === 403) {
        return { status: "expired", reason: "Session revoked." }
      }
      if (!res.ok) throw new Error(`Refresh failed: HTTP ${res.status}`)
      const data = (await res.json()) as AuthApiResponse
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

type OAuthSecrets = { accessToken: string; refreshToken: string }

export default {
  auth: {
    signInWithOAuth: async ({ code, redirectURL, codeVerifier }) => {
      const res = await fetch("https://api.example.com/oauth/token", {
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
      if (res.status === 400 || res.status === 401) {
        return { status: "rejected", message: "Authorization was rejected." }
      }
      if (!res.ok) throw new Error(`OAuth exchange failed: HTTP ${res.status}`)
      const data = (await res.json()) as {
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
