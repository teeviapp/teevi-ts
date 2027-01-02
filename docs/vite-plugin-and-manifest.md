# Vite Plugin and Manifest Reference

`@teeviapp/vite` bundles a Teevi extension into a single IIFE script (`dist/main.js`), computes its SHA-256 hash, copies the extension icon if present, and generates `dist/manifest.json`.

## Plugin Export and Signature

`@teeviapp/vite` exposes `teeviPlugin` as its default export alongside named TypeScript configuration types:

```typescript
import type { Plugin } from "vite"

export default function teeviPlugin(config: TeeviPluginConfig): Plugin
```

- **Peer dependency**: `vite: "^8.0.0"`.
- **Named type exports**: `TeeviPluginConfig`, `TeeviExtensionCapability`, `TeeviExtensionInput`, `TeeviAuthConfig`, `TeeviAuthMethod`, `TeeviAuthField`, `TeeviAuthFieldType`.

```typescript
import teevi, { type TeeviPluginConfig } from "@teeviapp/vite"
```

## Configuration Reference

```typescript
export type TeeviExtensionCapability =
  | "metadata"
  | "video"
  | "feed"
  | "live"
  | "auth"

export type TeeviExtensionInput = {
  id: string
  name: string
  required: boolean
  secret?: boolean
}

export type TeeviAuthFieldType =
  | "text"
  | "username"
  | "email"
  | "password"
  | "url"
  | "otp"

export type TeeviAuthField = {
  id: string
  name: string
  required: boolean
  secret?: boolean
  type?: TeeviAuthFieldType
  placeholder?: string
  description?: string
}

export type TeeviAuthMethod =
  | {
      type: "credentials"
      id?: string
      label?: string
      fields: TeeviAuthField[]
      helpURL?: string
    }
  | {
      type: "oauth"
      id?: string
      label?: string
      authorizeURL: string
      clientId: string
      scopes?: string[]
      pkce?: boolean
      queryParams?: Record<string, string>
    }

export type TeeviAuthConfig = {
  required: boolean
  methods: [TeeviAuthMethod, ...TeeviAuthMethod[]]
}

export type TeeviPluginConfig = {
  name: string
  entry?: string
  minify?: boolean
  assetsDir?: string
  iconResourceName?: string
  capabilities: TeeviExtensionCapability[]
  inputs?: TeeviExtensionInput[]
  auth?: TeeviAuthConfig
  note?: string
}
```

### TeeviPluginConfig Options

| Option             | Type                         | Required | Default          | Description                                                                                                                                      |
| :----------------- | :--------------------------- | :------- | :--------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`             | `string`                     | Yes      | —                | Human-readable display name written to `manifest.name`.                                                                                          |
| `capabilities`     | `TeeviExtensionCapability[]` | Yes      | —                | Enabled capabilities (`"metadata"`, `"video"`, `"feed"`, `"live"`, `"auth"`). Deduplicated via `Set` in `manifest.json`.                         |
| `entry`            | `string`                     | No       | `"src/index.ts"` | Entry point file path passed to Vite `build.lib.entry`.                                                                                          |
| `minify`           | `boolean`                    | No       | `true`           | Enables or disables bundle minification (`build.minify`).                                                                                        |
| `assetsDir`        | `string`                     | No       | `"public"`       | Source directory containing the icon asset. Sets Vite `publicDir`.                                                                               |
| `iconResourceName` | `string`                     | No       | `"icon.png"`     | Filename of the icon inside `assetsDir` and copied to `dist/`.                                                                                   |
| `inputs`           | `TeeviExtensionInput[]`      | No       | `[]`             | User-configurable inputs read at runtime via `Teevi.getInputValueById(id)`.                                                                      |
| `auth`             | `TeeviAuthConfig`            | No       | `undefined`      | Authentication configuration (`required` + non-empty `methods`). Required when `"auth"` is in `capabilities`; forbidden when `"auth"` is absent. |
| `note`             | `string`                     | No       | `undefined`      | Optional note included in `manifest.note` when defined.                                                                                          |

### TeeviExtensionInput Fields

| Field      | Type      | Required | Default     | Description                                                                        |
| :--------- | :-------- | :------- | :---------- | :--------------------------------------------------------------------------------- |
| `id`       | `string`  | Yes      | —           | Unique key passed to `Teevi.getInputValueById(id)`.                                |
| `name`     | `string`  | Yes      | —           | Label shown in the Teevi client UI.                                                |
| `required` | `boolean` | Yes      | —           | Whether the client requires a value from the user.                                 |
| `secret`   | `boolean` | No       | `undefined` | When `true`, masks sensitive input values (passwords, API keys, tokens) in the UI. |

### TeeviAuthConfig & TeeviAuthMethod

- `required`: When `true`, the host guides the user to sign in before using the extension; when `false`, sign-in is optional.
- `methods`: Non-empty array of `"credentials"` and/or `"oauth"` methods (ordered by UI preference). Each method has an effective identifier `method.id ?? method.type`, which must be unique across `methods`.
  - **`credentials`**: Form-based sign-in (username/password, server URL, or API token). Requires a non-empty `fields` array with unique `id`s and supports an optional `helpURL` (`http:` / `https:`).
  - **`oauth`**: OAuth 2.0 Authorization Code flow driven by the host browser session (`ASWebAuthenticationSession`). Requires a valid `http(s)` `authorizeURL` and non-empty `clientId`; supports optional `scopes`, `pkce` (default `true`), and `queryParams`.

## Validation and Error Behavior

| Condition                                                                   | Behavior                                                                                                                                                  |
| :-------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `capabilities` includes `"auth"` and `auth` is missing                      | Throws synchronously when calling `teevi(config)`: `Error("Validation error: The 'auth' capability is enabled, but 'auth' configuration is missing...")`. |
| `auth` is provided without `"auth"` in `capabilities`                       | Throws synchronously: `Error("Validation error: 'auth' configuration is provided, but the 'auth' capability is not enabled in 'capabilities'.")`.         |
| `auth.methods` is empty, has duplicate IDs, invalid URLs, or missing fields | Throws synchronously with a descriptive `Validation error: ...` message.                                                                                  |
| `./package.json` cannot be read or contains invalid JSON                    | Logs an error and rethrows during the `writeBundle` build hook.                                                                                           |
| `dist/main.js` chunk is missing or empty in the Rollup bundle               | Logs `No main.js found in bundle` and skips writing `manifest.json`.                                                                                      |
| `<assetsDir>/<iconResourceName>` does not exist                             | Silently skips copying the icon file; `iconResourceName` is still written to `manifest.json`.                                                             |
| Duplicate entries in `capabilities`                                         | Silently deduplicated via `[...new Set(config.capabilities)]`.                                                                                            |

## Build Behavior and Generated Manifest

The plugin sets `apply: "build"` (so it is inactive during `vite dev`) and merges the following Vite configuration:

```typescript
{
  build: {
    lib: {
      entry: config.entry ?? "src/index.ts",
      name: "teevi",
      fileName: () => "main.js",
      formats: ["iife"],
    },
    minify: config.minify ?? true,
    outDir: "dist",
    copyPublicDir: false,
  },
  publicDir: config.assetsDir ?? "public",
}
```

### Generated `dist/manifest.json` Schema

During `writeBundle`, the plugin computes the SHA-256 hex digest of `dist/main.js` and writes `dist/manifest.json`:

| Field              | Type                         | Source / Fallback                                                            |
| :----------------- | :--------------------------- | :--------------------------------------------------------------------------- |
| `id`               | `string`                     | `package.json` `name`                                                        |
| `name`             | `string`                     | `config.name`                                                                |
| `version`          | `string`                     | `package.json` `version`                                                     |
| `description`      | `string`                     | `package.json` `description` (fallback: `"Third-party extension for Teevi"`) |
| `author`           | `string`                     | `package.json` `author` (fallback: `"Unknown"`)                              |
| `homepage`         | `string` (optional)          | `package.json` `homepage` (omitted from JSON if `undefined`)                 |
| `hash`             | `string`                     | Lowercase hex SHA-256 digest of generated `main.js` code                     |
| `capabilities`     | `TeeviExtensionCapability[]` | Deduplicated `config.capabilities`                                           |
| `iconResourceName` | `string`                     | `config.iconResourceName` (fallback: `"icon.png"`)                           |
| `inputs`           | `TeeviExtensionInput[]`      | `config.inputs` (fallback: `[]`)                                             |
| `auth`             | `TeeviAuthConfig` (optional) | `config.auth` (omitted from JSON if `undefined`)                             |
| `note`             | `string` (optional)          | `config.note` (omitted from JSON if `undefined`)                             |
| `sdkVersion`       | `string`                     | Installed version of `@teeviapp/vite`                                        |

## Complete Configuration and Output Example

`package.json`:

```json
{
  "name": "@example/stream-provider",
  "version": "1.2.0",
  "description": "Streams catalog content for Teevi",
  "author": "Example Team",
  "homepage": "https://github.com/example/stream-provider",
  "type": "module",
  "scripts": {
    "build": "vite build"
  },
  "dependencies": {
    "@teeviapp/core": "^0.12.0"
  },
  "devDependencies": {
    "@teeviapp/vite": "^0.12.0",
    "typescript": "^5.9.3",
    "vite": "^8.0.0"
  }
}
```

`vite.config.ts`:

```typescript
import { defineConfig } from "vite"
import teevi from "@teeviapp/vite"

export default defineConfig({
  plugins: [
    teevi({
      name: "Stream Provider",
      entry: "src/index.ts",
      minify: true,
      assetsDir: "public",
      iconResourceName: "icon.png",
      capabilities: ["metadata", "video", "auth"],
      inputs: [{ id: "mirror", name: "Preferred Mirror URL", required: false }],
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
      note: "Requires an active account.",
    }),
  ],
})
```

Generated `dist/manifest.json` after running `npm run build`:

```json
{
  "id": "@example/stream-provider",
  "name": "Stream Provider",
  "version": "1.2.0",
  "description": "Streams catalog content for Teevi",
  "author": "Example Team",
  "hash": "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
  "capabilities": ["metadata", "video", "auth"],
  "homepage": "https://github.com/example/stream-provider",
  "iconResourceName": "icon.png",
  "inputs": [
    {
      "id": "mirror",
      "name": "Preferred Mirror URL",
      "required": false
    }
  ],
  "auth": {
    "required": true,
    "methods": [
      {
        "type": "credentials",
        "fields": [
          {
            "id": "username",
            "name": "Username",
            "type": "username",
            "required": true
          },
          {
            "id": "password",
            "name": "Password",
            "type": "password",
            "required": true,
            "secret": true
          }
        ]
      }
    ]
  },
  "note": "Requires an active account.",
  "sdkVersion": "0.12.0"
}
```

## What NOT to Do

- **Do not enable `"auth"` in `capabilities` without a valid `auth` configuration (or configure `auth` without `"auth"` in `capabilities`).** Plugin initialization throws synchronously.
- **Do not override `build.lib.formats`, `build.lib.name`, or `build.lib.fileName`.** The Teevi host expects an IIFE bundle at `dist/main.js` exposing the global `teevi` variable.
- **Do not expect arbitrary files in `public/` to be copied into `dist/`.** `copyPublicDir` is forced to `false`; only `<assetsDir>/<iconResourceName>` is copied.
- **Do not edit `dist/manifest.json` manually after building.** Modifying `dist/main.js` or `manifest.json` out of sync invalidates the SHA-256 `hash` field.
