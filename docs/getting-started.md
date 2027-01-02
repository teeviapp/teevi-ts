# Getting Started

This guide covers prerequisites, project scaffolding, manual setup, composing multiple capabilities, building, and distributing a Teevi extension.

## Prerequisites

- **Node.js**: `22` or newer (matches CI configuration).
- **TypeScript**: `5.0+` (scaffolded template installs `^5.6.2`).
- **Vite**: `^6.0.0` (required peer dependency of `@teeviapp/vite`).

## Scaffolding a New Extension

Run `@teeviapp/create-extension` using your preferred package manager with an optional `[target-dir]` positional argument:

```bash
# npm
npm create @teeviapp/extension my-extension

# pnpm
pnpm create @teeviapp/extension my-extension

# yarn
yarn create @teeviapp/extension my-extension

# bun
bun create @teeviapp/extension my-extension
```

You can also invoke it directly via `npx @teeviapp/create-extension [target-dir]`. The package exposes the binary names `create-teevi-extension` and `create-extension`.

### Interactive Prompts

The CLI guides you through the following prompts:

| Prompt                 | Default                      | Validation / Behavior                                                                                                                                             |
| :--------------------- | :--------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Target directory       | `teevi-extension`            | Skipped if `[target-dir]` is passed on the command line.                                                                                                          |
| Overwrite confirmation | Cancel                       | Shown only if the target directory exists and is non-empty (a directory containing only `.git` counts as empty). Confirming deletes existing files except `.git`. |
| Package name           | Derived from target dir      | Used as `manifest.id`. Must match `^(?:@[a-z0-9-*~][a-z0-9-*._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$`.                                                                   |
| Extension display name | Derived from package name    | Written to `name` in `vite.config.ts` and `README.md`.                                                                                                            |
| Description            | `"A Teevi extension"`        | Written to `package.json` `description` and `README.md`.                                                                                                          |
| Author                 | `git config user.name` or "" | Written to `package.json` `author`.                                                                                                                               |
| Capabilities           | `metadata`, `video`          | Multi-select from `metadata`, `video`, `feed`, `live`, `auth`. At least 1 capability is required.                                                                 |
| Auth methods           | `credentials`                | Shown only when `auth` is selected. Multi-select from `credentials` and `oauth`.                                                                                  |
| Credentials preset     | `username-password`          | Shown only when `credentials` is selected. Choose `username-password`, `api-token`, or `server-credentials`.                                                      |
| Auth required          | `true` (`Required`)          | Shown only when `auth` is selected. Controls `auth.required` in `vite.config.ts`.                                                                                 |
| Auth lifecycle hooks   | `false`                      | Shown only when `auth` is selected. Optionally scaffolds `auth.refreshSession` and `auth.signOut`.                                                                |
| Custom user inputs     | `false`                      | Optionally scaffolds a starter `inputs` array in `vite.config.ts` (read via `Teevi.getInputValueById`).                                                           |

### Non-Interactive Mode

Pass `-y` / `--yes` with any CLI flags to skip prompts:

```bash
npx @teeviapp/create-extension my-extension \
  --yes \
  --name @myorg/my-extension \
  --display-name "My Extension" \
  --capabilities metadata,video,auth \
  --auth-methods credentials,oauth \
  --auth-required \
  --auth-lifecycle
```

Run `npx @teeviapp/create-extension --help` to list all options.

### Generated Project Layout

```text
my-extension/
├── .gitignore
├── README.md
├── package.json
├── public/              # Place icon.png here (optional)
├── src/
│   └── index.ts         # Default export typed with `satisfies`
├── tsconfig.json
└── vite.config.ts       # Configures @teeviapp/vite
```

After scaffolding completes:

```bash
cd my-extension
npm install
npm run build
```

## Manual Setup

Create the following four files to set up a Teevi extension without the CLI.

`package.json`:

```json
{
  "name": "my-teevi-extension",
  "version": "1.0.0",
  "description": "Custom Teevi extension",
  "author": "Your Name",
  "type": "module",
  "scripts": {
    "build": "vite build"
  },
  "dependencies": {
    "@teeviapp/core": "^0.11.0"
  },
  "devDependencies": {
    "@teeviapp/vite": "^0.11.0",
    "typescript": "^5.6.2",
    "vite": "^6.0.0"
  }
}
```

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true
  },
  "include": ["src"]
}
```

`vite.config.ts`:

```typescript
import { defineConfig } from "vite"
import teevi from "@teeviapp/vite"

export default defineConfig({
  plugins: [
    teevi({
      name: "My Teevi Extension",
      capabilities: ["metadata", "video"],
    }),
  ],
})
```

`src/index.ts`:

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
    const encoded = encodeURIComponent(query)
    const response = await fetch(`https://api.example.com/search?q=${encoded}`)
    if (!response.ok) {
      throw new Error(`Search failed: HTTP ${response.status}`)
    }
    return (await response.json()) as TeeviShowEntry[]
  },

  fetchShow: async (showId: string): Promise<TeeviShow> => {
    const encoded = encodeURIComponent(showId)
    const response = await fetch(`https://api.example.com/shows/${encoded}`)
    if (!response.ok) {
      throw new Error(`Show ${showId} failed: HTTP ${response.status}`)
    }
    return (await response.json()) as TeeviShow
  },

  fetchEpisodes: async (
    showId: string,
    season: number
  ): Promise<TeeviShowEpisode[]> => {
    const encoded = encodeURIComponent(showId)
    const response = await fetch(
      `https://api.example.com/shows/${encoded}/seasons/${season}`
    )
    if (!response.ok) {
      throw new Error(`Episodes failed: HTTP ${response.status}`)
    }
    return (await response.json()) as TeeviShowEpisode[]
  },

  fetchVideoAssets: async (mediaId: string): Promise<TeeviVideoAsset[]> => {
    const encoded = encodeURIComponent(mediaId)
    const response = await fetch(`https://api.example.com/assets/${encoded}`)
    if (!response.ok) {
      throw new Error(`Assets failed: HTTP ${response.status}`)
    }
    return (await response.json()) as TeeviVideoAsset[]
  },
} satisfies TeeviVideoExtension
```

## Combining Multiple Capabilities

Combine extension interfaces using TypeScript intersections (`&`) and verify the default export with `satisfies`. Both `TeeviVideoExtension` and `TeeviFeedExtension` already extend `TeeviMetadataExtension`, so `TeeviMetadataExtension` does not need to be added separately to the type intersection.

In `vite.config.ts`, declare every capability your extension implements (duplicates are automatically deduplicated via `Set` when generating `manifest.json`). When `"auth"` is included, `auth` must define `required` and a non-empty `methods` array:

```typescript
import { defineConfig } from "vite"
import teevi from "@teeviapp/vite"

export default defineConfig({
  plugins: [
    teevi({
      name: "Full Extension",
      capabilities: ["metadata", "video", "feed", "auth"],
      auth: {
        required: true,
        methods: [
          {
            type: "credentials",
            fields: [
              {
                id: "username",
                name: "Username",
                type: "username",
                required: true,
              },
              {
                id: "password",
                name: "Password",
                type: "password",
                required: true,
                secret: true,
              },
            ],
          },
        ],
      },
    }),
  ],
})
```

In `src/index.ts`, implement every required method from the intersected types:

```typescript
import type {
  TeeviAuthExtension,
  TeeviFeedCollection,
  TeeviFeedExtension,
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
      throw new Error(`Show ${showId} failed: HTTP ${response.status}`)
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
      throw new Error(`Episodes failed: HTTP ${response.status}`)
    }
    return (await response.json()) as TeeviShowEpisode[]
  },

  fetchVideoAssets: async (mediaId: string): Promise<TeeviVideoAsset[]> => {
    const response = await fetch(
      `https://api.example.com/assets/${encodeURIComponent(mediaId)}`
    )
    if (!response.ok) {
      throw new Error(`Assets failed: HTTP ${response.status}`)
    }
    return (await response.json()) as TeeviVideoAsset[]
  },

  fetchFeedCollections: async (): Promise<TeeviFeedCollection[]> => {
    const response = await fetch("https://api.example.com/feed/collections")
    if (!response.ok) {
      throw new Error(`Collections failed: HTTP ${response.status}`)
    }
    return (await response.json()) as TeeviFeedCollection[]
  },

  fetchTrendingShows: async (): Promise<TeeviShow[]> => {
    const response = await fetch("https://api.example.com/feed/trending")
    if (!response.ok) {
      throw new Error(`Trending failed: HTTP ${response.status}`)
    }
    return (await response.json()) as TeeviShow[]
  },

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
        return { status: "rejected", message: "Invalid credentials" }
      }
      if (!response.ok) {
        throw new Error(`Sign-in failed: HTTP ${response.status}`)
      }
      const data = (await response.json()) as {
        accessToken: string
        expiresIn: number
      }
      return {
        status: "authenticated",
        session: {
          secrets: { accessToken: data.accessToken },
          expiresAt: Date.now() + data.expiresIn * 1000,
        },
      }
    },
  },
} satisfies TeeviVideoExtension & TeeviFeedExtension & TeeviAuthExtension
```

## Building and Distributing

Run the production build:

```bash
npm run build
```

This invokes `vite build`, which outputs:

- `dist/main.js` — bundled IIFE script exposing the global `teevi` object.
- `dist/manifest.json` — metadata manifest containing the SHA-256 `hash` of `dist/main.js`.
- `dist/<iconResourceName>` — copied from `<assetsDir>/<iconResourceName>` (defaults to `public/icon.png` → `dist/icon.png`) if that file exists.

### Hosting and Installation Link

1. Upload the contents of `dist/` to any static HTTPS host (GitHub Pages, Netlify, Vercel, or Cloudflare Pages).
2. Share the Teevi deep link pointing to the hosted directory containing `manifest.json` and `main.js`:

   ```text
   teeviapp://extensions?url=https://your-domain.com/path-to-dist/
   ```

3. Use valid semantic versioning (`MAJOR.MINOR.PATCH`) in `package.json` `version`. The Teevi host parses `manifest.version` with SemVer to compare updates; invalid version strings disable comparison.

## What NOT to Do

- **Do not run `vite` (dev server) expecting `dist/main.js` or `dist/manifest.json`.** `@teeviapp/vite` sets `apply: "build"`, so it runs only during `vite build`.
- **Do not add named exports alongside `export default` in `src/index.ts`.** Rollup wraps mixed exports into `teevi.default.<method>` instead of `teevi.<method>`, breaking host calls.
- **Do not omit `name` or `version` from `package.json`.** `@teeviapp/vite` reads `./package.json` to populate `manifest.id` and `manifest.version`.
- **Do not place non-icon files in `public/` expecting them in `dist/`.** `@teeviapp/vite` sets `copyPublicDir: false` and copies only the single configured icon file.
