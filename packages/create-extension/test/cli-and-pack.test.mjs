import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, "../../..")
const cliEntry = path.join(rootDir, "packages/create-extension/dist/index.js")
const corePkg = JSON.parse(
  fs.readFileSync(path.join(rootDir, "packages/core/package.json"), "utf-8")
)
const vitePkg = JSON.parse(
  fs.readFileSync(path.join(rootDir, "packages/vite/package.json"), "utf-8")
)
const createExtPkg = JSON.parse(
  fs.readFileSync(
    path.join(rootDir, "packages/create-extension/package.json"),
    "utf-8"
  )
)

function packDryRunFiles(packageDir, cacheDir) {
  const raw = execFileSync(
    "npm",
    ["pack", "--json", "--dry-run", "--cache", cacheDir],
    {
      cwd: packageDir,
      encoding: "utf-8",
    }
  )
  const [packInfo] = JSON.parse(raw)
  return new Set(packInfo.files.map((file) => file.path))
}

function runCli(args, { cwd, env } = {}) {
  return spawnSync(process.execPath, [cliEntry, ...args], {
    cwd,
    env: { ...process.env, ...env },
    encoding: "utf-8",
  })
}

function resolveWorkspaceBin(name) {
  const candidates = [
    path.join(rootDir, "node_modules/.bin", name),
    path.join(rootDir, "packages/vite/node_modules/.bin", name),
  ]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate
  }
  throw new Error(`Could not locate workspace binary "${name}"`)
}

function resolveWorkspacePackage(pkgName) {
  const candidates = [
    path.join(rootDir, "node_modules", pkgName),
    path.join(rootDir, "packages/vite/node_modules", pkgName),
  ]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate
  }
  throw new Error(`Could not locate workspace package "${pkgName}"`)
}

function verifyGeneratedProjectBuilds(projectDir) {
  const projectNodeModules = path.join(projectDir, "node_modules")
  fs.mkdirSync(projectNodeModules, { recursive: true })
  fs.symlinkSync(
    path.join(rootDir, "node_modules/@teeviapp"),
    path.join(projectNodeModules, "@teeviapp"),
    "dir"
  )
  fs.symlinkSync(
    resolveWorkspacePackage("vite"),
    path.join(projectNodeModules, "vite"),
    "dir"
  )

  const tscBin = resolveWorkspaceBin("tsc")
  const viteBin = resolveWorkspaceBin("vite")

  execFileSync(tscBin, ["--noEmit"], {
    cwd: projectDir,
    encoding: "utf-8",
  })

  execFileSync(viteBin, ["build"], {
    cwd: projectDir,
    encoding: "utf-8",
  })

  const manifestPath = path.join(projectDir, "dist/manifest.json")
  const bundlePath = path.join(projectDir, "dist/main.js")
  assert.ok(fs.existsSync(bundlePath), "vite build should emit dist/main.js")
  assert.ok(
    fs.existsSync(manifestPath),
    "vite build should emit dist/manifest.json"
  )

  return JSON.parse(fs.readFileSync(manifestPath, "utf-8"))
}

test("create-extension dist/index.js is a standalone zero-dep CLI with inlined stubs and versions", () => {
  const bundle = fs.readFileSync(cliEntry, "utf-8")

  assert.equal(
    createExtPkg.dependencies,
    undefined,
    "@teeviapp/create-extension should bundle its CLI dependencies and declare no runtime dependencies"
  )
  assert.ok(
    bundle.startsWith("#!/usr/bin/env node\n"),
    "dist/index.js should start with node shebang"
  )
  assert.ok(
    !bundle.includes("./stubs.json"),
    "dist/index.js must inline stubs.json instead of importing it at runtime"
  )

  for (const symbol of [
    "TeeviMetadataExtension",
    "TeeviVideoExtension",
    "TeeviFeedExtension",
    "TeeviLiveExtension",
    "TeeviAuthExtension",
    "signInWithCredentials",
    "signInWithOAuth",
    "refreshSession",
    "signOut",
  ]) {
    assert.ok(bundle.includes(symbol), `dist/index.js should include ${symbol}`)
  }

  assert.ok(
    bundle.includes(corePkg.version),
    `dist/index.js should embed @teeviapp/core version ${corePkg.version}`
  )
  assert.ok(
    bundle.includes(vitePkg.version),
    `dist/index.js should embed @teeviapp/vite version ${vitePkg.version}`
  )
})

test("CLI --help and --version flags work cleanly", () => {
  const helpRes = runCli(["--help"])
  assert.equal(helpRes.status, 0)
  assert.match(helpRes.stdout, /npm create @teeviapp\/extension/)
  assert.match(helpRes.stdout, /--auth-methods/)

  const versionRes = runCli(["--version"])
  assert.equal(versionRes.status, 0)
  assert.equal(versionRes.stdout.trim(), createExtPkg.version)
})

test("non-interactive default scaffolding builds and typechecks cleanly", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "teevi-scaffold-def-"))

  try {
    const res = runCli(["my-ext", "--yes"], {
      cwd: tmpDir,
      env: { npm_config_user_agent: "pnpm/9.15.0 npm/? node/v22.0.0" },
    })
    assert.equal(res.status, 0, res.stderr)
    assert.match(res.stdout, /pnpm install/)

    const projectDir = path.join(tmpDir, "my-ext")
    const pkg = JSON.parse(
      fs.readFileSync(path.join(projectDir, "package.json"), "utf-8")
    )
    assert.equal(pkg.name, "my-ext")
    assert.equal(pkg.private, true)
    assert.equal(pkg.scripts.dev, "vite build --watch")
    assert.equal(pkg.scripts.build, "tsc --noEmit && vite build")
    assert.equal(pkg.scripts.preview, "vite preview")
    assert.equal(pkg.scripts.typecheck, "tsc --noEmit")
    assert.equal(pkg.dependencies["@teeviapp/core"], `^${corePkg.version}`)
    assert.equal(pkg.devDependencies["@teeviapp/vite"], `^${vitePkg.version}`)

    assert.ok(fs.existsSync(path.join(projectDir, ".gitignore")))
    assert.ok(fs.existsSync(path.join(projectDir, "public")))

    const indexTs = fs.readFileSync(
      path.join(projectDir, "src/index.ts"),
      "utf-8"
    )
    assert.match(indexTs, /satisfies TeeviVideoExtension\b/)
    assert.ok(
      !indexTs.includes("TeeviMetadataExtension"),
      "TeeviVideoExtension already extends TeeviMetadataExtension"
    )

    const readme = fs.readFileSync(path.join(projectDir, "README.md"), "utf-8")
    assert.match(readme, /pnpm install/)
    assert.match(readme, /pnpm build/)

    const manifest = verifyGeneratedProjectBuilds(projectDir)
    assert.equal(manifest.id, "my-ext")
    assert.equal(manifest.name, "My Ext")
    assert.deepEqual(manifest.capabilities, ["metadata", "video"])
    assert.equal(manifest.auth, undefined)
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test("full auth scaffolding supports oauth-only, optional auth, and lifecycle hooks", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "teevi-scaffold-oauth-"))

  try {
    const res = runCli(
      [
        "live-oauth-ext",
        "--yes",
        "--capabilities",
        "live,auth",
        "--auth-methods",
        "oauth",
        "--auth-optional",
        "--auth-lifecycle",
      ],
      { cwd: tmpDir }
    )
    assert.equal(res.status, 0, res.stderr)

    const projectDir = path.join(tmpDir, "live-oauth-ext")
    const indexTs = fs.readFileSync(
      path.join(projectDir, "src/index.ts"),
      "utf-8"
    )
    assert.match(indexTs, /satisfies TeeviLiveExtension & TeeviAuthExtension\b/)
    assert.ok(indexTs.includes("signInWithOAuth"))
    assert.ok(indexTs.includes("refreshSession"))
    assert.ok(indexTs.includes("signOut"))
    assert.ok(!indexTs.includes("signInWithCredentials"))

    const manifest = verifyGeneratedProjectBuilds(projectDir)
    assert.deepEqual(manifest.capabilities, ["live", "auth"])
    assert.equal(manifest.auth.required, false)
    assert.equal(manifest.auth.methods.length, 1)
    assert.equal(manifest.auth.methods[0].type, "oauth")
    assert.equal(manifest.auth.methods[0].pkce, true)
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test("full auth scaffolding supports credentials + oauth together and escapes special characters safely", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "teevi-scaffold-both-"))

  try {
    const res = runCli(
      [
        "dual-auth-ext",
        "--yes",
        "--name",
        "@acme/dual-auth",
        "--display-name",
        'Bob "The Dev" Stream',
        "--description",
        'Supports "quotes" & \\backslashes',
        "--author",
        'Alice "A" Smith',
        "--capabilities",
        "metadata,video,feed,auth",
        "--auth-methods",
        "credentials,oauth",
        "--auth-required",
      ],
      { cwd: tmpDir }
    )
    assert.equal(res.status, 0, res.stderr)

    const projectDir = path.join(tmpDir, "dual-auth-ext")
    const pkg = JSON.parse(
      fs.readFileSync(path.join(projectDir, "package.json"), "utf-8")
    )
    assert.equal(pkg.name, "@acme/dual-auth")
    assert.equal(pkg.description, 'Supports "quotes" & \\backslashes')
    assert.equal(pkg.author, 'Alice "A" Smith')

    const indexTs = fs.readFileSync(
      path.join(projectDir, "src/index.ts"),
      "utf-8"
    )
    assert.match(
      indexTs,
      /satisfies TeeviVideoExtension & TeeviFeedExtension & TeeviAuthExtension\b/
    )
    assert.ok(indexTs.includes("signInWithCredentials"))
    assert.ok(indexTs.includes("signInWithOAuth"))
    assert.ok(!indexTs.includes("refreshSession"))

    const manifest = verifyGeneratedProjectBuilds(projectDir)
    assert.equal(manifest.id, "@acme/dual-auth")
    assert.equal(manifest.name, 'Bob "The Dev" Stream')
    assert.equal(manifest.auth.required, true)
    assert.deepEqual(
      manifest.auth.methods.map((m) => m.type),
      ["credentials", "oauth"]
    )
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test("credentials presets and --inputs scaffold valid vite.config.ts and manifest", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "teevi-scaffold-inp-"))

  try {
    // 1. api-token preset + --inputs
    const tokenRes = runCli(
      [
        "token-ext",
        "--yes",
        "--capabilities",
        "metadata,auth",
        "--auth-methods",
        "credentials",
        "--credentials-preset",
        "api-token",
        "--inputs",
      ],
      { cwd: tmpDir }
    )
    assert.equal(tokenRes.status, 0, tokenRes.stderr)

    const tokenManifest = verifyGeneratedProjectBuilds(
      path.join(tmpDir, "token-ext")
    )
    assert.deepEqual(
      tokenManifest.auth.methods[0].fields.map((f) => f.id),
      ["apiToken"]
    )
    assert.equal(tokenManifest.inputs.length, 1)
    assert.equal(tokenManifest.inputs[0].id, "mirrorUrl")

    // 2. server-credentials preset
    const serverRes = runCli(
      [
        "server-ext",
        "--yes",
        "--capabilities",
        "metadata,auth",
        "--auth-methods",
        "credentials",
        "--credentials-preset",
        "server-credentials",
      ],
      { cwd: tmpDir }
    )
    assert.equal(serverRes.status, 0, serverRes.stderr)

    const serverManifest = verifyGeneratedProjectBuilds(
      path.join(tmpDir, "server-ext")
    )
    assert.deepEqual(
      serverManifest.auth.methods[0].fields.map((f) => f.id),
      ["serverUrl", "username", "password"]
    )
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test("handles current directory '.', overwrite preserving .git, and rejects invalid arguments", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "teevi-scaffold-edge-"))

  try {
    // 1. Scaffolding into '.' derives valid package name from folder basename
    const dotDir = path.join(tmpDir, "My Cool Extension")
    fs.mkdirSync(dotDir, { recursive: true })
    const dotRes = runCli([".", "--yes"], { cwd: dotDir })
    assert.equal(dotRes.status, 0, dotRes.stderr)
    const dotPkg = JSON.parse(
      fs.readFileSync(path.join(dotDir, "package.json"), "utf-8")
    )
    assert.equal(dotPkg.name, "my-cool-extension")

    // 2. Non-empty directory fails without --overwrite
    const failOverwrite = runCli([".", "--yes"], { cwd: dotDir })
    assert.notEqual(failOverwrite.status, 0)
    assert.match(failOverwrite.stderr, /not empty/)

    // 3. With --overwrite clears old files while preserving .git
    fs.mkdirSync(path.join(dotDir, ".git"), { recursive: true })
    fs.writeFileSync(path.join(dotDir, ".git/HEAD"), "ref: refs/heads/main\n")
    fs.writeFileSync(path.join(dotDir, "stale.txt"), "remove me")
    const okOverwrite = runCli([".", "--yes", "--overwrite"], { cwd: dotDir })
    assert.equal(okOverwrite.status, 0, okOverwrite.stderr)
    assert.ok(fs.existsSync(path.join(dotDir, ".git/HEAD")))
    assert.ok(!fs.existsSync(path.join(dotDir, "stale.txt")))

    // 4. Invalid flags / values exit non-zero
    assert.notEqual(
      runCli(["bad", "--yes", "--name", "INVALID NAME"], { cwd: tmpDir })
        .status,
      0
    )
    assert.notEqual(
      runCli(["bad", "--yes", "--capabilities", "unknown"], { cwd: tmpDir })
        .status,
      0
    )
    assert.notEqual(
      runCli(["bad", "--yes", "--auth-required", "--auth-optional"], {
        cwd: tmpDir,
      }).status,
      0
    )
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test("sandbox types allow supported APIs and reject unsupported DOM/Node APIs at compile time", () => {
  const tmpDir = fs.mkdtempSync(
    path.join(os.tmpdir(), "teevi-scaffold-sandbox-")
  )

  try {
    const res = runCli(["sandbox-ext", "--yes"], { cwd: tmpDir })
    assert.equal(res.status, 0, res.stderr)

    const projectDir = path.join(tmpDir, "sandbox-ext")
    const projectNodeModules = path.join(projectDir, "node_modules")
    fs.mkdirSync(projectNodeModules, { recursive: true })
    fs.symlinkSync(
      path.join(rootDir, "node_modules/@teeviapp"),
      path.join(projectNodeModules, "@teeviapp"),
      "dir"
    )
    const tscBin = resolveWorkspaceBin("tsc")

    // Positive test: all supported sandbox APIs compile cleanly without DOM/Node libs
    fs.writeFileSync(
      path.join(projectDir, "src/index.ts"),
      `import type {
  TeeviFetchResponse,
  TeeviVideoExtension,
} from "@teeviapp/core"

async function checkSandbox(): Promise<TeeviFetchResponse> {
  const url = new URL("/search", "https://api.example.com")
  const params = new URLSearchParams({ q: "test" })
  params.set("lang", Teevi.language ?? "en")
  params.append("tag", "hd")
  params.sort()
  const _keys: string[] = params.keys()
  const _vals: string[] = params.values()
  const _size: number = params.size
  url.search = params.toString()

  console.debug("debug", url.href, _keys, _vals, _size)
  console.log("log", Teevi.userAgent, Teevi.getInputValueById("mirrorUrl"))
  console.info("info")
  console.warn("warn")
  console.error("error")

  await Teevi.storage?.set("k", "v")
  await Teevi.cache?.set("c", "v", { ttlSeconds: 60 })
  await Teevi.auth?.getSession()

  const response = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "force-cache",
  })
  const _ct: string | null = response.headers.get("content-type")
  const _has: boolean = response.headers.has("content-type")
  const _hKeys: string[] = response.headers.keys()
  const _hVals: string[] = response.headers.values()
  const _text: string = await response.text()
  const _json: unknown = await response.json()
  void [_ct, _has, _hKeys, _hVals, _text, _json]
  return response
}

export default {
  fetchShowsByQuery: async (_query) => {
    await checkSandbox()
    return []
  },
  fetchShow: async (_showId) => {
    throw new Error("Not implemented")
  },
  fetchEpisodes: async (_showId, _season) => [],
  fetchVideoAssets: async (_mediaId) => [],
} satisfies TeeviVideoExtension
`
    )

    const okCheck = spawnSync(tscBin, ["--noEmit"], {
      cwd: projectDir,
      encoding: "utf-8",
    })
    assert.equal(
      okCheck.status,
      0,
      `Supported sandbox APIs should typecheck:\n${okCheck.stdout}\n${okCheck.stderr}`
    )

    // Negative tests: forbidden DOM/Node/unsupported APIs must fail tsc --noEmit
    const forbiddenCases = [
      ["localStorage", `const _x = localStorage.getItem("k")`],
      ["setTimeout", `setTimeout(() => {}, 10)`],
      ["atob", `const _x = atob("aGVsbG8=")`],
      ["new Headers", `const _x = new Headers()`],
      ["URL.canParse", `const _x = URL.canParse("https://example.com")`],
      ["URLSearchParams.entries", `const _x = new URLSearchParams().entries()`],
      ["console.table", `console.table([1, 2, 3])`],
      [
        "response.blob",
        `async function f() { const r = await fetch("https://example.com"); return r.blob() }`,
      ],
    ]

    for (const [label, snippet] of forbiddenCases) {
      fs.writeFileSync(
        path.join(projectDir, "src/forbidden.ts"),
        `${snippet}\nexport {}\n`
      )
      const failCheck = spawnSync(tscBin, ["--noEmit"], {
        cwd: projectDir,
        encoding: "utf-8",
      })
      assert.notEqual(
        failCheck.status,
        0,
        `Forbidden sandbox API "${label}" must fail tsc --noEmit`
      )
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test("all workspace tarballs include expected files and runtime dependencies", () => {
  const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), "teevi-npm-cache-"))

  try {
    const coreFiles = packDryRunFiles(
      path.join(rootDir, "packages/core"),
      cacheDir
    )
    for (const file of [
      "dist/index.d.ts",
      "dist/index.js",
      "dist/sandbox.d.ts",
      "dist/sandbox.js",
      "docs/getting-started.md",
      "docs/extensions-api.md",
      "docs/types-reference.md",
      "docs/runtime-environment.md",
      "docs/vite-plugin-and-manifest.md",
      "docs/ai-agent-guidelines.md",
      "LICENSE",
      "README.md",
      "package.json",
    ]) {
      assert.ok(coreFiles.has(file), `@teeviapp/core tarball missing ${file}`)
    }

    const viteFiles = packDryRunFiles(
      path.join(rootDir, "packages/vite"),
      cacheDir
    )
    for (const file of [
      "dist/index.js",
      "dist/index.d.ts",
      "LICENSE",
      "README.md",
      "package.json",
    ]) {
      assert.ok(viteFiles.has(file), `@teeviapp/vite tarball missing ${file}`)
    }
    assert.ok(
      vitePkg.dependencies?.picocolors,
      "@teeviapp/vite must list picocolors in dependencies"
    )
    assert.equal(
      vitePkg.devDependencies?.picocolors,
      undefined,
      "@teeviapp/vite must not list picocolors in devDependencies"
    )

    const createExtFiles = packDryRunFiles(
      path.join(rootDir, "packages/create-extension"),
      cacheDir
    )
    for (const file of [
      "dist/index.js",
      "template/_gitignore",
      "template/package.json",
      "template/tsconfig.json",
      "template/README.md",
      "LICENSE",
      "README.md",
      "package.json",
    ]) {
      assert.ok(
        createExtFiles.has(file),
        `@teeviapp/create-extension tarball missing ${file}`
      )
    }
  } finally {
    fs.rmSync(cacheDir, { recursive: true, force: true })
  }
})
