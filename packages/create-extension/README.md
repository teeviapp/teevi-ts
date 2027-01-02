# `@teeviapp/create-extension`

Interactive (and scriptable) CLI scaffolder that generates a ready-to-build TypeScript + Vite project for Teevi extensions.

## Usage

```bash
# npm
npm create @teeviapp/extension my-extension

# pnpm
pnpm create @teeviapp/extension my-extension

# yarn
yarn create @teeviapp/extension my-extension

# bun
bun create @teeviapp/extension my-extension

# or directly via npx
npx @teeviapp/create-extension my-extension
```

## Non-Interactive Mode

Pass `-y` / `--yes` along with any flags to skip prompts (useful for scripts, CI, or quick scaffolding):

```bash
npx @teeviapp/create-extension my-extension \
  --yes \
  --name @myorg/my-extension \
  --display-name "My Extension" \
  --capabilities metadata,video,auth \
  --auth-methods credentials,oauth \
  --credentials-preset username-password \
  --auth-required \
  --auth-lifecycle \
  --inputs
```

Run `npx @teeviapp/create-extension --help` to see all available flags.

## Documentation

- [Main Repository](https://github.com/teeviapp/teevi-ts)
- [Getting Started](https://github.com/teeviapp/teevi-ts/blob/main/docs/getting-started.md)
