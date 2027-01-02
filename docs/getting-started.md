# Getting Started

This guide covers prerequisites, project scaffolding, manual setup, composing capabilities, building, and distributing a Teevi extension.

## Prerequisites

- **Node.js**: `22.12` or newer.
- **TypeScript**: `5.0+`.
- **Vite**: `^8.0.0` (required peer dependency of `@teeviapp/vite`).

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
  --auth-lifecycle \
  --inputs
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
  "private": true,
  "description": "Custom Teevi extension",
  "author": "Your Name",
  "type": "module",
  "engines": {
    "node": ">=22.12.0"
  },
  "scripts": {
    "dev": "vite build --watch",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@teeviapp/core": "latest"
  },
  "devDependencies": {
    "@teeviapp/vite": "latest",
    "typescript": "^5.9.3",
    "vite": "^8.0.0"
  }
}
```

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2023",
    "lib": ["ES2023"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "types": ["@teeviapp/core/sandbox"],
    "strict": true,
    "noEmit": true,
    "isolatedModules": true,
    "verbatimModuleSyntax": true,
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

`src/index.ts`: implement the required capability interface(s) as the single default export using `satisfies` — see [Extensions API Reference](./extensions-api.md) for complete examples per capability.

## Combining Multiple Capabilities

Combine extension interfaces using TypeScript intersections (`&`) and verify the default export with `satisfies`. Both `TeeviVideoExtension` and `TeeviFeedExtension` already extend `TeeviMetadataExtension`, so `TeeviMetadataExtension` does not need to be added separately to the intersection:

```typescript
import type {
  TeeviAuthExtension,
  TeeviFeedExtension,
  TeeviVideoExtension,
} from "@teeviapp/core"

export default {
  // Implement metadata, video, feed, and auth methods...
} satisfies TeeviVideoExtension & TeeviFeedExtension & TeeviAuthExtension
```

In `vite.config.ts`, declare every capability your extension implements (duplicates are deduplicated in `manifest.json`). When `"auth"` is included, `auth` must define `required` and a non-empty `methods` array — see [Vite Plugin and Manifest Reference](./vite-plugin-and-manifest.md).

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

## Key Constraints

- **Use `vite build` (or `vite build --watch`), not `vite` dev server**: `@teeviapp/vite` sets `apply: "build"`.
- **Single `export default` only in `src/index.ts`**: adding named exports breaks global `teevi.<method>` exposure.
- **Keep `name` and `version` in `package.json`**: `@teeviapp/vite` reads them for `manifest.id` and `manifest.version`.
- **Only the icon is copied from `public/`**: `copyPublicDir` is forced to `false`.
