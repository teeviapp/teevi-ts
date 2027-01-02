# <%= displayName %>

<%= description %>

## Development

```bash
# Install dependencies
<%= installCommand %>

# Watch and rebuild on changes
<%= runCommand %> dev

# Type-check only
<%= runCommand %> typecheck

# Type-check and build for production
<%= runCommand %> build

# Serve dist/ locally over HTTP (add -- --host for LAN/device testing)
<%= runCommand %> preview
```

Place an optional `icon.png` inside `public/` to include it in the build.
The compiled bundle (`main.js`) and `manifest.json` will be written to `dist/`.

## Documentation

Full offline documentation (including `ai-agent-guidelines.md`) is bundled inside `node_modules/@teeviapp/core/docs/`.
