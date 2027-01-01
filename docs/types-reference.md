# Types Reference

This document lists all 12 data model types exported by `@teeviapp/core`. Because `@teeviapp/core` uses `export type *`, it emits no runtime JavaScript; always import these types using `import type`.

## Show Types

### TeeviShowKind

```typescript
export type TeeviShowKind = "movie" | "series"
```

Distinguishes movies from episodic TV series.

### TeeviShowStatus

```typescript
export type TeeviShowStatus =
  | "airing"
  | "ended"
  | "upcoming"
  | "canceled"
  | "hiatus"
```

| Value        | Meaning                            |
| :----------- | :--------------------------------- |
| `"airing"`   | Actively releasing episodes.       |
| `"ended"`    | Show has concluded.                |
| `"upcoming"` | Planned but not released yet.      |
| `"canceled"` | Officially canceled.               |
| `"hiatus"`   | Temporarily paused but may return. |

### TeeviShowEntry

Lightweight representation used in search results, feed collections, related shows, and franchise lists.

```typescript
export type TeeviShowEntry = {
  kind: TeeviShowKind
  id: string
  title: string
  language?: string
  languages?: string[]
  posterURL?: string
  year?: number
}
```

| Field       | Type            | Required | Format / Notes                                                                                                  |
| :---------- | :-------------- | :------- | :-------------------------------------------------------------------------------------------------------------- |
| `kind`      | `TeeviShowKind` | Yes      | `"movie"` or `"series"`.                                                                                        |
| `id`        | `string`        | Yes      | Unique show identifier.                                                                                         |
| `title`     | `string`        | Yes      | Display title of the show.                                                                                      |
| `language`  | `string`        | No       | Primary language in ISO 639-1 format (e.g., `"en"`, `"ja"`). Kept populated for backward compatibility.         |
| `languages` | `string[]`      | No       | All available audio languages in ISO 639-1 format, ordered with primary/preferred first (e.g., `["ja", "it"]`). |
| `posterURL` | `string`        | No       | URL of the poster image.                                                                                        |
| `year`      | `number`        | No       | Release year of the movie or first/last air year of the series.                                                 |

```typescript
import type { TeeviShowEntry } from "@teeviapp/core"

const entry: TeeviShowEntry = {
  kind: "series",
  id: "show-101",
  title: "Signal Lost",
  language: "en",
  languages: ["en", "it"],
  posterURL: "https://cdn.example.com/posters/101.jpg",
  year: 2025,
}
```

### TeeviShow

Detailed metadata for a movie or series.

```typescript
export type TeeviShow = {
  kind: TeeviShowKind
  id: string
  title: string
  language?: string
  languages?: string[]
  posterURL?: string
  cleanPosterURL?: string
  backdropURL?: string
  logoURL?: string
  overview: string
  releaseDate: string
  duration: number
  genres: string[]
  seasons?: TeeviShowSeason[]
  rating?: number
  status?: TeeviShowStatus
  relatedShows?: TeeviShowEntry[]
  franchiseShows?: TeeviShowEntry[]
}
```

| Field            | Type                | Required | Format / Notes                                                       |
| :--------------- | :------------------ | :------- | :------------------------------------------------------------------- |
| `kind`           | `TeeviShowKind`     | Yes      | `"movie"` or `"series"`.                                             |
| `id`             | `string`            | Yes      | Unique show identifier.                                              |
| `title`          | `string`            | Yes      | Display title.                                                       |
| `language`       | `string`            | No       | Primary audio language (ISO 639-1). Kept for backward compatibility. |
| `languages`      | `string[]`          | No       | Available audio languages (ISO 639-1), ordered primary first.        |
| `posterURL`      | `string`            | No       | URL of the poster image.                                             |
| `cleanPosterURL` | `string`            | No       | URL of the poster image without logo or text overlays.               |
| `backdropURL`    | `string`            | No       | URL of the backdrop image.                                           |
| `logoURL`        | `string`            | No       | URL of the show logo image.                                          |
| `overview`       | `string`            | Yes      | Synopsis or overview text.                                           |
| `releaseDate`    | `string`            | Yes      | ISO date string in exact `yyyy-MM-dd` format (e.g., `"2025-03-14"`). |
| `duration`       | `number`            | Yes      | Duration in **seconds** (e.g., `6420` for 1h 47m).                   |
| `genres`         | `string[]`          | Yes      | List of genre names.                                                 |
| `seasons`        | `TeeviShowSeason[]` | No       | List of seasons. Present **only** for `kind: "series"`.              |
| `rating`         | `number`            | No       | Average rating of the show.                                          |
| `status`         | `TeeviShowStatus`   | No       | Current release status.                                              |
| `relatedShows`   | `TeeviShowEntry[]`  | No       | Related shows.                                                       |
| `franchiseShows` | `TeeviShowEntry[]`  | No       | Other entries in the same franchise.                                 |

```typescript
import type { TeeviShow } from "@teeviapp/core"

const movie: TeeviShow = {
  kind: "movie",
  id: "movie-42",
  title: "Night Orbit",
  language: "en",
  languages: ["en"],
  posterURL: "https://cdn.example.com/posters/42.jpg",
  cleanPosterURL: "https://cdn.example.com/posters/42-clean.jpg",
  backdropURL: "https://cdn.example.com/backdrops/42.jpg",
  logoURL: "https://cdn.example.com/logos/42.png",
  overview: "An orbital maintenance crew races to avoid debris.",
  releaseDate: "2026-01-20",
  duration: 6420,
  genres: ["Sci-Fi", "Thriller"],
  rating: 7.9,
}

const series: TeeviShow = {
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
  seasons: [
    { number: 1, name: "Season 1" },
    { number: 2, name: "Season 2" },
  ],
  rating: 8.4,
  status: "airing",
  relatedShows: [
    {
      kind: "movie",
      id: "movie-42",
      title: "Night Orbit",
      year: 2026,
    },
  ],
}
```

### TeeviShowSeason

```typescript
export type TeeviShowSeason = {
  number: number
  name?: string
}
```

| Field    | Type     | Required | Format / Notes                         |
| :------- | :------- | :------- | :------------------------------------- |
| `number` | `number` | Yes      | Season number.                         |
| `name`   | `string` | No       | Optional display title for the season. |

### TeeviShowEpisode

```typescript
export type TeeviShowEpisode = {
  id: string
  number: number
  title?: string
  thumbnailURL?: string
  overview?: string
  duration?: number
  isFiller?: boolean
  languages?: string[]
}
```

| Field          | Type       | Required | Format / Notes                                                         |
| :------------- | :--------- | :------- | :--------------------------------------------------------------------- |
| `id`           | `string`   | Yes      | Unique episode identifier (passed as `mediaId` to `fetchVideoAssets`). |
| `number`       | `number`   | Yes      | Episode number within the season.                                      |
| `title`        | `string`   | No       | Optional episode title.                                                |
| `thumbnailURL` | `string`   | No       | Optional episode thumbnail URL.                                        |
| `overview`     | `string`   | No       | Optional episode synopsis.                                             |
| `duration`     | `number`   | No       | Optional episode duration in **seconds**.                              |
| `isFiller`     | `boolean`  | No       | `true` if the episode is non-canonical filler content.                 |
| `languages`    | `string[]` | No       | Optional audio languages available for this episode (ISO 639-1).       |

```typescript
import type { TeeviShowEpisode } from "@teeviapp/core"

const episode: TeeviShowEpisode = {
  id: "ep-101-1",
  number: 1,
  title: "Carrier Wave",
  thumbnailURL: "https://cdn.example.com/thumbs/101-1.jpg",
  overview: "The station picks up an anomalous pulse.",
  duration: 2880,
  isFiller: false,
  languages: ["en", "it"],
}
```

## Video Types

### TeeviVideoAsset

Represents a direct playable stream URL with optional HTTP request headers and version/mirror grouping metadata.

```typescript
export type TeeviVideoAsset = {
  url: string
  headers?: Record<string, string>
  language?: string
  hardsubLanguage?: string
  label?: string
  server?: string
}
```

| Field             | Type                     | Required | Format / Notes                                                                                                        |
| :---------------- | :----------------------- | :------- | :-------------------------------------------------------------------------------------------------------------------- |
| `url`             | `string`                 | Yes      | Direct playable stream URL (e.g., HLS `.m3u8`, DASH, or MP4).                                                         |
| `headers`         | `Record<string, string>` | No       | HTTP headers required when requesting the stream URL.                                                                 |
| `language`        | `string`                 | No       | Spoken audio language in ISO 639-1 format (e.g., `"ja"`, `"it"`, `"en"`).                                             |
| `hardsubLanguage` | `string`                 | No       | Language of burned-in (hardcoded) subtitles in ISO 639-1 format. Omit for soft/embedded subtitle tracks.              |
| `label`           | `string`                 | No       | Human-readable edition/version label (e.g., `"Black & White"`, `"Director's Cut"`).                                   |
| `server`          | `string`                 | No       | Mirror/server name (e.g., `"Server 1"`, `"Primary"`, `"Backup"`). Does not create a new selectable version by itself. |

See [Grouping Rules: Selectable Versions vs. Fallback Mirrors](./extensions-api.md#grouping-rules-selectable-versions-vs-fallback-mirrors) for how Teevi groups arrays of `TeeviVideoAsset`.

```typescript
import type { TeeviVideoAsset } from "@teeviapp/core"

const asset: TeeviVideoAsset = {
  url: "https://cdn-a.example.com/episode-1-sub-it.m3u8",
  headers: { Referer: "https://player.example.com/" },
  language: "ja",
  hardsubLanguage: "it",
  label: "Uncensored",
  server: "Server 1",
}
```

## Feed Types

### TeeviFeedCategory

Controls ordering and display priority of feed collections.

```typescript
export type TeeviFeedCategory =
  | "new"
  | "hot"
  | "recommended"
  | "movies"
  | "series"
```

| Value           | Group               | Purpose                                 |
| :-------------- | :------------------ | :-------------------------------------- |
| `"new"`         | High priority (top) | New releases or recently added content. |
| `"hot"`         | High priority (top) | Popular or trending content.            |
| `"recommended"` | High priority (top) | Personalized recommendations.           |
| `"movies"`      | Content type        | Movie collections.                      |
| `"series"`      | Content type        | TV series collections.                  |

### TeeviFeedCollection

```typescript
export type TeeviFeedCollection = {
  id: string
  name: string
  category?: TeeviFeedCategory
  imageURL?: string
  shows: TeeviShowEntry[]
}
```

| Field      | Type                | Required | Format / Notes                                  |
| :--------- | :------------------ | :------- | :---------------------------------------------- |
| `id`       | `string`            | Yes      | Unique collection identifier.                   |
| `name`     | `string`            | Yes      | Display name of the collection.                 |
| `category` | `TeeviFeedCategory` | No       | Optional display priority/type category.        |
| `imageURL` | `string`            | No       | Optional image URL representing the collection. |
| `shows`    | `TeeviShowEntry[]`  | Yes      | Lightweight show entries in this collection.    |

```typescript
import type { TeeviFeedCollection } from "@teeviapp/core"

const collection: TeeviFeedCollection = {
  id: "trending-now",
  name: "Trending Now",
  category: "hot",
  imageURL: "https://cdn.example.com/collections/trending.jpg",
  shows: [
    {
      kind: "movie",
      id: "movie-42",
      title: "Night Orbit",
      posterURL: "https://cdn.example.com/posters/42.jpg",
      year: 2026,
    },
  ],
}
```

## Live TV Types

### TeeviLiveChannel

```typescript
export type TeeviLiveChannel = {
  id: string
  name: string
  type: "channel" | "event"
  logoURL?: string
  category?: string
  description?: string
  language?: string
  geoblocked?: boolean
}
```

| Field         | Type                   | Required | Format / Notes                                                |
| :------------ | :--------------------- | :------- | :------------------------------------------------------------ |
| `id`          | `string`               | Yes      | Unique channel or event identifier.                           |
| `name`        | `string`               | Yes      | Display name.                                                 |
| `type`        | `"channel" \| "event"` | Yes      | Distinguishes continuous channels from scheduled live events. |
| `logoURL`     | `string`               | No       | Optional logo image URL.                                      |
| `category`    | `string`               | No       | Optional category label (e.g., `"Sports"`, `"News"`).         |
| `description` | `string`               | No       | Optional description of the channel or event.                 |
| `language`    | `string`               | No       | Optional channel language (ISO 639-1).                        |
| `geoblocked`  | `boolean`              | No       | `true` if availability is restricted by geographic region.    |

```typescript
import type { TeeviLiveChannel } from "@teeviapp/core"

const channel: TeeviLiveChannel = {
  id: "ch-sports-1",
  name: "Sports HD",
  type: "channel",
  logoURL: "https://cdn.example.com/logos/sports-hd.png",
  category: "Sports",
  language: "en",
  geoblocked: false,
}
```

### TeeviLiveProgram

```typescript
export type TeeviLiveProgram = {
  id: string
  channelId: string
  title: string
  description?: string
  startDate: string
  endDate: string
}
```

| Field         | Type     | Required | Format / Notes                                            |
| :------------ | :------- | :------- | :-------------------------------------------------------- |
| `id`          | `string` | Yes      | Unique program identifier.                                |
| `channelId`   | `string` | Yes      | ID of the owning `TeeviLiveChannel`.                      |
| `title`       | `string` | Yes      | Program title.                                            |
| `description` | `string` | No       | Optional program description.                             |
| `startDate`   | `string` | Yes      | UTC ISO timestamp in exact format `YYYY-MM-DDThh:mm:ssZ`. |
| `endDate`     | `string` | Yes      | UTC ISO timestamp in exact format `YYYY-MM-DDThh:mm:ssZ`. |

```typescript
import type { TeeviLiveProgram } from "@teeviapp/core"

const program: TeeviLiveProgram = {
  id: "prog-500",
  channelId: "ch-sports-1",
  title: "Champions Live",
  description: "Pre-match studio coverage.",
  startDate: "2026-12-30T19:00:00Z",
  endDate: "2026-12-30T21:30:00Z",
}
```

## Session Types

### TeeviAccount

Public account metadata displayed in the host UI and safe to cache outside the Keychain.

```typescript
export type TeeviAccount = {
  id?: string
  displayName?: string
  username?: string
  email?: string
  avatarURL?: string
}
```

| Field         | Type     | Required | Format / Notes                           |
| :------------ | :------- | :------- | :--------------------------------------- |
| `id`          | `string` | No       | Stable provider user/account identifier. |
| `displayName` | `string` | No       | Human-readable display name.             |
| `username`    | `string` | No       | Account handle or login username.        |
| `email`       | `string` | No       | Account email address.                   |
| `avatarURL`   | `string` | No       | URL of the account avatar image.         |

### TeeviSession

Represents a persisted user session returned by `TeeviAuthExtension.auth` sign-in/refresh hooks and retrieved at runtime through `Teevi.auth?.getSession()` or `Teevi.auth?.refreshSession()`.

```typescript
export type TeeviSession<
  TSecrets extends Record<string, string> = Record<string, string>,
> = {
  secrets: TSecrets
  expiresAt?: number
  account?: TeeviAccount
}
```

| Field       | Type           | Required | Format / Notes                                                                                                                  |
| :---------- | :------------- | :------- | :------------------------------------------------------------------------------------------------------------------------------ |
| `secrets`   | `TSecrets`     | Yes      | Secret string map persisted encrypted in the host Keychain (e.g., `{ accessToken, refreshToken }`, `{ apiKey }`, `{ cookie }`). |
| `expiresAt` | `number`       | No       | Expiration timestamp in **epoch milliseconds** (e.g., `Date.now() + 3600 * 1000`). Used by the host for proactive refresh.      |
| `account`   | `TeeviAccount` | No       | Optional public account profile displayed by the host UI.                                                                       |

```typescript
import type { TeeviSession } from "@teeviapp/core"

type MySecrets = {
  accessToken: string
  refreshToken: string
}

const session: TeeviSession<MySecrets> = {
  secrets: {
    accessToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.example",
    refreshToken: "rt_example_98765",
  },
  expiresAt: Date.now() + 3600 * 1000,
  account: {
    id: "usr-42",
    displayName: "Alex Rivera",
    username: "alex",
    email: "alex@example.com",
    avatarURL: "https://cdn.example.com/avatars/alex.png",
  },
}
```

## What NOT to Do

- **Do not use `"popular"` for `TeeviFeedCategory`.** Valid values are `"new"`, `"hot"`, `"recommended"`, `"movies"`, and `"series"`.
- **Do not pass `duration` in minutes or milliseconds.** `TeeviShow.duration` and `TeeviShowEpisode.duration` are measured in **seconds**.
- **Do not pass `TeeviSession.expiresAt` in Unix seconds.** It must be in **epoch milliseconds** (`Date.now() + expiresInSeconds * 1000`).
- **Do not pass non-`yyyy-MM-dd` strings to `TeeviShow.releaseDate`.** Avoid full ISO timestamps or locale-specific dates.
- **Do not pass non-UTC or fractional-second timestamps to `TeeviLiveProgram.startDate` or `endDate`.** Use exact format `YYYY-MM-DDThh:mm:ssZ`.
- **Do not include `seasons` on `kind: "movie"` shows.** Populate `seasons` only when `kind === "series"`.
- **Do not put non-string values inside `TeeviSession.secrets` or non-JSON-serializable values (`Date`, `Map`, `Set`, functions, class instances) in returned objects.**
