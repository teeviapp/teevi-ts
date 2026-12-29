# Teevi SDK for TypeScript

[![npm version](https://img.shields.io/npm/v/@teeviapp/core.svg?style=flat-square)](https://www.npmjs.com/package/@teeviapp/core)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-blue?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/license-Apache--2.0-green?style=flat-square)](https://www.apache.org/licenses/LICENSE-2.0)

`teevi-ts` provides TypeScript type definitions, a Vite 6 build plugin, and an interactive project scaffolder for building, bundling, and distributing extensions for the Teevi platform.

## Packages

| Package                      | Version  | Purpose                                                                                                                    |
| :--------------------------- | :------- | :------------------------------------------------------------------------------------------------------------------------- |
| `@teeviapp/core`             | `0.11.0` | Type-only exports (`export type *`) for extension contracts, data models, and the global `Teevi` runtime declaration.      |
| `@teeviapp/vite`             | `0.11.0` | Vite 6 plugin (`apply: "build"`) that bundles an extension as an IIFE (`dist/main.js`) and generates `dist/manifest.json`. |
| `@teeviapp/create-extension` | `0.11.0` | Interactive CLI scaffolder that generates a ready-to-build TypeScript + Vite extension project.                            |

## Installation

### Scaffold a New Project (Recommended)

```bash
# npm
npx @teeviapp/create-extension

# pnpm
pnpm dlx @teeviapp/create-extension

# yarn
yarn dlx @teeviapp/create-extension

# bun
bunx @teeviapp/create-extension
```

### Manual Installation

`@teeviapp/vite` requires `vite` (`^6.0.0`) as a peer dependency.

```bash
# npm
npm install @teeviapp/core && npm install -D @teeviapp/vite vite@^6.0.0 typescript@^5.6.2

# pnpm
pnpm add @teeviapp/core && pnpm add -D @teeviapp/vite vite@^6.0.0 typescript@^5.6.2

# yarn
yarn add @teeviapp/core && yarn add -D @teeviapp/vite vite@^6.0.0 typescript@^5.6.2

# bun
bun add @teeviapp/core && bun add -D @teeviapp/vite vite@^6.0.0 typescript@^5.6.2
```

## Quick Start

Create `vite.config.ts`:

```typescript
import { defineConfig } from "vite"
import teevi from "@teeviapp/vite"

export default defineConfig({
  plugins: [
    teevi({
      name: "Example Video Extension",
      capabilities: ["metadata", "video"],
    }),
  ],
})
```

Create `src/index.ts` implementing all methods required by `TeeviVideoExtension` (which extends `TeeviMetadataExtension`):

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
      throw new Error(`Search failed with HTTP ${response.status}`)
    }
    const items = (await response.json()) as TeeviShowEntry[]
    return items
  },

  fetchShow: async (showId: string): Promise<TeeviShow> => {
    const response = await fetch(
      `https://api.example.com/shows/${encodeURIComponent(showId)}`
    )
    if (!response.ok) {
      throw new Error(`Show ${showId} not found (HTTP ${response.status})`)
    }
    const show = (await response.json()) as TeeviShow
    return show
  },

  fetchEpisodes: async (
    showId: string,
    season: number
  ): Promise<TeeviShowEpisode[]> => {
    const response = await fetch(
      `https://api.example.com/shows/${encodeURIComponent(showId)}/seasons/${season}`
    )
    if (!response.ok) {
      throw new Error(
        `Episodes fetch failed for ${showId} S${season} (HTTP ${response.status})`
      )
    }
    const episodes = (await response.json()) as TeeviShowEpisode[]
    return episodes
  },

  fetchVideoAssets: async (mediaId: string): Promise<TeeviVideoAsset[]> => {
    return [
      {
        url: `https://cdn.example.com/streams/${encodeURIComponent(mediaId)}.m3u8`,
        language: "en",
        server: "Primary",
      },
    ]
  },
} satisfies TeeviVideoExtension
```

Build the extension:

```bash
npm run build
```

Expected output directory structure:

```text
dist/
├── main.js          # Minified IIFE bundle exposing global `teevi`
├── manifest.json    # Generated extension manifest with SHA-256 hash
└── icon.png         # Copied only if public/icon.png exists
```

Example generated `dist/manifest.json`:

```json
{
  "id": "example-video-extension",
  "name": "Example Video Extension",
  "version": "1.0.0",
  "description": "An example Teevi extension",
  "author": "Example Author",
  "hash": "<64-char-sha256-hex-of-main.js>",
  "capabilities": ["metadata", "video"],
  "iconResourceName": "icon.png",
  "inputs": [],
  "credentials": [],
  "sdkVersion": "0.11.0"
}
```

## Documentation

| Document                                                                 | Description                                                                                                           |
| :----------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| [Getting Started](./docs/getting-started.md)                             | Prerequisites, CLI scaffolding prompts, manual setup, capability composition, and distribution.                       |
| [Extensions API Reference](./docs/extensions-api.md)                     | Complete signatures, parameters, return types, edge cases, and grouping rules for all five extension interfaces.      |
| [Types Reference](./docs/types-reference.md)                             | Exact TypeScript definitions, field constraints, units, and examples for all data model types in `@teeviapp/core`.    |
| [Runtime Environment](./docs/runtime-environment.md)                     | Global `Teevi` runtime object, user inputs, authentication session flows, and sandbox Web API availability.           |
| [Vite Plugin and Manifest Reference](./docs/vite-plugin-and-manifest.md) | Configuration options, validation errors, build overrides, and generated `manifest.json` schema for `@teeviapp/vite`. |
| [AI Agent and Code Generation Guidelines](./docs/ai-agent-guidelines.md) | Mandatory invariants, capability-to-interface mapping, anti-patterns, and canonical strict TypeScript templates.      |

## Examples and Support

- [Official Extensions](https://github.com/teeviapp/teevi-official-extensions)
- [Issue Tracker](https://github.com/teeviapp/teevi-ts/issues)
