# `@teeviapp/vite`

Vite 6 plugin that bundles a Teevi extension as an IIFE (`dist/main.js`), computes its SHA-256 hash, copies the icon asset if present, and generates `dist/manifest.json`.

## Installation

```bash
npm install -D @teeviapp/vite vite@^6.0.0
```

## Usage

```typescript
import { defineConfig } from "vite"
import teevi from "@teeviapp/vite"

export default defineConfig({
  plugins: [
    teevi({
      name: "Example Extension",
      capabilities: ["metadata", "video"],
    }),
  ],
})
```

## Documentation

- [Main Repository](https://github.com/teeviapp/teevi-ts)
- [Vite Plugin and Manifest Reference](https://github.com/teeviapp/teevi-ts/blob/main/docs/vite-plugin-and-manifest.md)
