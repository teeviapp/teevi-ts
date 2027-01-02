# <%= displayName %>

<%= description %>

## Development

```bash
# Install dependencies
<%= installCommand %>

# Type-check the extension
<%= runCommand %> typecheck

# Watch and rebuild on changes
<%= runCommand %> dev

# Build for production
<%= runCommand %> build
```

Place an optional `icon.png` inside `public/` to include it in the build.
The compiled bundle (`main.js`) and `manifest.json` will be written to `dist/`.

## Documentation

Full offline documentation (including `ai-agent-guidelines.md`) is bundled inside `node_modules/@teeviapp/core/docs/`.
