import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, "../../..")
const corePkg = JSON.parse(
  fs.readFileSync(path.join(rootDir, "packages/core/package.json"), "utf-8")
)
const vitePkg = JSON.parse(
  fs.readFileSync(path.join(rootDir, "packages/vite/package.json"), "utf-8")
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

test("create-extension dist/index.js is a standalone CLI with inlined stubs and versions", () => {
  const bundlePath = path.join(
    rootDir,
    "packages/create-extension/dist/index.js"
  )
  const bundle = fs.readFileSync(bundlePath, "utf-8")

  assert.ok(
    bundle.startsWith("#!/usr/bin/env node\n"),
    "dist/index.js should start with node shebang"
  )
  assert.ok(
    !bundle.includes("./stubs.json"),
    "dist/index.js must inline stubs.json instead of importing it at runtime"
  )

  for (const interfaceName of [
    "TeeviMetadataExtension",
    "TeeviVideoExtension",
    "TeeviFeedExtension",
    "TeeviLiveExtension",
    "TeeviAuthExtension",
  ]) {
    assert.ok(
      bundle.includes(interfaceName),
      `dist/index.js should include ${interfaceName}`
    )
  }

  assert.ok(
    bundle.includes("signInWithCredentials"),
    "dist/index.js should include signInWithCredentials auth stub"
  )

  assert.ok(
    bundle.includes(corePkg.version),
    `dist/index.js should embed @teeviapp/core version ${corePkg.version}`
  )
  assert.ok(
    bundle.includes(vitePkg.version),
    `dist/index.js should embed @teeviapp/vite version ${vitePkg.version}`
  )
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
      "template/vite.config.ts",
      "template/tsconfig.json",
      "template/src/index.ts",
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
