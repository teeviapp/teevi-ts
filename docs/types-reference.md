# Types Reference

Data model types exported by `@teeviapp/core` (`export type *` — always import with `import type`). For full inline JSDoc, inspect `node_modules/@teeviapp/core/dist/index.d.ts`.

## Show Types

```typescript
export type TeeviShowKind = "movie" | "series"

export type TeeviShowStatus =
  | "airing"
  | "ended"
  | "upcoming"
  | "canceled"
  | "hiatus"

export type TeeviShowEntry = {
  kind: TeeviShowKind
  id: string
  title: string
  language?: string
  languages?: string[]
  posterURL?: string
  year?: number
}

export type TeeviShowSeason = {
  number: number
  name?: string
}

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

### Constraints

- `language` / `languages`: ISO 639-1 audio codes (e.g., `"en"`, `"ja"`). Order `languages` primary-first; keep `language` populated for backward compatibility.
- `releaseDate`: exact `yyyy-MM-dd` format (e.g., `"2025-03-14"`).
- `duration`: integer **seconds** (on both `TeeviShow` and `TeeviShowEpisode`).
- `seasons`: populate **only** when `kind === "series"`.
- `cleanPosterURL`: poster without logo or text overlays.
- `TeeviShowEpisode.id`: passed as `mediaId` to `fetchVideoAssets` for series episodes (movies pass `TeeviShow.id`).

## Video Types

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

### Constraints

- `language`: spoken audio language (ISO 639-1).
- `hardsubLanguage`: burned-in (hardcoded) subtitle language (ISO 639-1). **Omit** for soft/embedded HLS or MP4 subtitle tracks.
- `label`: edition/version label (e.g., `"Uncensored"`, `"Director's Cut"`).
- `server`: mirror label only — does **not** create a separate selectable version by itself. See [Grouping Rules](./extensions-api.md#grouping-rules-selectable-versions-vs-fallback-mirrors).

## Feed Types

```typescript
export type TeeviFeedCategory =
  | "new"
  | "hot"
  | "recommended"
  | "movies"
  | "series"

export type TeeviFeedCollection = {
  id: string
  name: string
  category?: TeeviFeedCategory
  imageURL?: string
  shows: TeeviShowEntry[]
}
```

- High-priority categories (`"new"`, `"hot"`, `"recommended"`) appear first; `"movies"` and `"series"` group by content type. Do not use `"popular"` (use `"hot"`).

## Live TV Types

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

export type TeeviLiveProgram = {
  id: string
  channelId: string
  title: string
  description?: string
  startDate: string
  endDate: string
}
```

### Constraints

- `startDate` / `endDate`: strict UTC ISO timestamp `YYYY-MM-DDThh:mm:ssZ` (e.g., `"2026-12-30T19:00:00Z"`).
- `type`: `"channel"` for continuous streams, `"event"` for scheduled live broadcasts.

## Session Types

```typescript
export type TeeviAccount = {
  id?: string
  displayName?: string
  username?: string
  email?: string
  avatarURL?: string
}

export type TeeviSession<
  TSecrets extends Record<string, string> = Record<string, string>,
> = {
  secrets: TSecrets
  expiresAt?: number
  account?: TeeviAccount
}
```

### Constraints

- `secrets`: string-only map persisted encrypted in the host Keychain.
- `expiresAt`: **epoch milliseconds** (`Date.now() + expiresInSeconds * 1000`), not Unix seconds.
- `account`: public profile metadata safe to cache outside the Keychain.
- All returned data models must be plain JSON-serializable objects (no `Date`, `Map`, `Set`, functions, or class instances).
