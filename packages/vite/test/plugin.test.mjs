import assert from "node:assert/strict"
import crypto from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"
import { build } from "vite"
import teeviPlugin from "../dist/index.js"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const vitePkg = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../package.json"), "utf-8")
)

test("throws synchronously when auth capability lacks credentials", () => {
  assert.throws(
    () =>
      teeviPlugin({
        name: "Auth Extension",
        capabilities: ["auth"],
      }),
    /Validation error: The 'auth' capability is enabled/
  )

  assert.throws(
    () =>
      teeviPlugin({
        name: "Auth Extension",
        capabilities: ["auth"],
        credentials: [],
      }),
    /Validation error: The 'auth' capability is enabled/
  )
})

test("builds main.js, writes manifest.json with matching SHA-256, and copies icon", async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "teevi-vite-test-"))
  const originalCwd = process.cwd()

  try {
    fs.mkdirSync(path.join(tempDir, "src"), { recursive: true })
    fs.mkdirSync(path.join(tempDir, "public"), { recursive: true })

    fs.writeFileSync(
      path.join(tempDir, "package.json"),
      JSON.stringify(
        {
          name: "@example/test-extension",
          version: "1.2.3",
          description: "A test extension",
          author: "Teevi Test",
          homepage: "https://example.com",
          type: "module",
        },
        null,
        2
      )
    )

    fs.writeFileSync(
      path.join(tempDir, "src/index.ts"),
      `export default {
  fetchShowsByQuery: async () => [],
  fetchShow: async (id: string) => ({ id }),
  fetchEpisodes: async () => [],
}\n`
    )

    const fakeIcon = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ])
    fs.writeFileSync(path.join(tempDir, "public/icon.png"), fakeIcon)

    process.chdir(tempDir)

    await build({
      configFile: false,
      logLevel: "silent",
      plugins: [
        teeviPlugin({
          name: "Test Extension",
          capabilities: ["metadata", "video", "metadata"],
          note: "Hello",
        }),
      ],
    })

    const mainJsPath = path.join(tempDir, "dist/main.js")
    const manifestPath = path.join(tempDir, "dist/manifest.json")
    const iconOutPath = path.join(tempDir, "dist/icon.png")

    assert.ok(fs.existsSync(mainJsPath), "dist/main.js should exist")
    assert.ok(fs.existsSync(manifestPath), "dist/manifest.json should exist")
    assert.ok(fs.existsSync(iconOutPath), "dist/icon.png should exist")

    const mainJs = fs.readFileSync(mainJsPath, "utf-8")
    assert.ok(mainJs.length > 0, "dist/main.js should be non-empty")

    const expectedHash = crypto
      .createHash("sha256")
      .update(mainJs)
      .digest("hex")
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"))

    assert.equal(manifest.id, "@example/test-extension")
    assert.equal(manifest.name, "Test Extension")
    assert.equal(manifest.version, "1.2.3")
    assert.equal(manifest.description, "A test extension")
    assert.equal(manifest.author, "Teevi Test")
    assert.equal(manifest.homepage, "https://example.com")
    assert.deepEqual(manifest.capabilities, ["metadata", "video"])
    assert.equal(manifest.iconResourceName, "icon.png")
    assert.deepEqual(manifest.inputs, [])
    assert.deepEqual(manifest.credentials, [])
    assert.equal(manifest.note, "Hello")
    assert.equal(manifest.sdkVersion, vitePkg.version)
    assert.equal(manifest.hash, expectedHash)

    const copiedIcon = fs.readFileSync(iconOutPath)
    assert.deepEqual(copiedIcon, fakeIcon)
  } finally {
    process.chdir(originalCwd)
    fs.rmSync(tempDir, { recursive: true, force: true })
  }
})
