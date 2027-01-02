# Teevi SDK for TypeScript

[![npm version](https://img.shields.io/npm/v/@teeviapp/core.svg?style=flat-square)](https://www.npmjs.com/package/@teeviapp/core)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-blue?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/license-Apache--2.0-green?style=flat-square)](https://www.apache.org/licenses/LICENSE-2.0)

`teevi-ts` provides TypeScript type definitions, a Vite 6 build plugin, and a CLI scaffolder for building, bundling, and distributing extensions for the Teevi platform.

## Packages

| Package                      | Purpose                                                                                                                               |
| :--------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ |
| `@teeviapp/core`             | Type-only exports (`export type *`) for extension contracts, data models, the global `Teevi` runtime, and bundled offline `docs/`.    |
| `@teeviapp/vite`             | Vite 6 plugin (`apply: "build"`) that bundles an extension as an IIFE (`dist/main.js`) and generates `dist/manifest.json`.            |
| `@teeviapp/create-extension` | Interactive and scriptable CLI scaffolder (`npm create @teeviapp/extension`) for ready-to-build TypeScript + Vite extension projects. |

## Installation

### Scaffold a New Project (Recommended)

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

### Manual Installation

`@teeviapp/vite` requires `vite` (`^6.0.0`) as a peer dependency.

```bash
# npm
npm install @teeviapp/core && npm install -D @teeviapp/vite vite@^6.0.0 typescript

# pnpm
pnpm add @teeviapp/core && pnpm add -D @teeviapp/vite vite@^6.0.0 typescript

# yarn
yarn add @teeviapp/core && yarn add -D @teeviapp/vite vite@^6.0.0 typescript

# bun
bun add @teeviapp/core && bun add -D @teeviapp/vite vite@^6.0.0 typescript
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

Create `src/index.ts` implementing `TeeviVideoExtension` (which extends `TeeviMetadataExtension`):

```typescript
import type {
  TeeviShow,
  TeeviShowEntry,
  TeeviShowEpisode,
  TeeviVideoAsset,
  TeeviVideoExtension,
} from "@teeviapp/core"

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Request failed (${response.status}): ${url}`)
  }
  return (await response.json()) as T
}

export default {
  fetchShowsByQuery: (query) =>
    fetchJson<TeeviShowEntry[]>(
      `https://api.example.com/search?q=${encodeURIComponent(query)}`
    ),

  fetchShow: (showId) =>
    fetchJson<TeeviShow>(
      `https://api.example.com/shows/${encodeURIComponent(showId)}`
    ),

  fetchEpisodes: (showId, season) =>
    fetchJson<TeeviShowEpisode[]>(
      `https://api.example.com/shows/${encodeURIComponent(showId)}/seasons/${season}`
    ),

  fetchVideoAssets: async (mediaId): Promise<TeeviVideoAsset[]> => [
    {
      url: `https://cdn.example.com/streams/${encodeURIComponent(mediaId)}.m3u8`,
      language: "en",
      server: "Primary",
    },
  ],
} satisfies TeeviVideoExtension
```

Build the extension:

```bash
npm run build
```

Expected output:

```text
dist/
├── main.js          # Minified IIFE bundle exposing global `teevi`
├── manifest.json    # Generated extension manifest with SHA-256 hash
└── icon.png         # Copied only if public/icon.png exists
```

## Documentation

All documentation below is also bundled offline inside `@teeviapp/core` under `node_modules/@teeviapp/core/docs/`:

| Document                                                                 | Description                                                                                                   |
| :----------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------ |
| [Getting Started](./docs/getting-started.md)                             | Prerequisites, CLI scaffolding prompts & flags, manual setup, capability composition, and distribution.       |
| [Extensions API Reference](./docs/extensions-api.md)                     | Signatures, edge cases, grouping rules, and examples for all five extension interfaces.                       |
| [Types Reference](./docs/types-reference.md)                             | Data model definitions, field constraints, units, and date formats in `@teeviapp/core`.                       |
| [Runtime Environment](./docs/runtime-environment.md)                     | Global `Teevi` runtime object, storage/cache, user inputs, auth sessions, and sandbox Web API constraints.    |
| [Vite Plugin and Manifest Reference](./docs/vite-plugin-and-manifest.md) | Plugin options, validation rules, build overrides, and generated `manifest.json` schema for `@teeviapp/vite`. |
| [AI Agent and Code Generation Guidelines](./docs/ai-agent-guidelines.md) | Compact, deterministic invariants, capability mapping, and anti-patterns for LLMs and coding agents.          |

## Examples and Support

- [Official Extensions](https://github.com/teeviapp/teevi-official-extensions)
- [Issue Tracker](https://github.com/teeviapp/teevi-ts/issues)
