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

test("validates auth capability and auth configuration synchronously", () => {
  // Missing auth config when auth capability is enabled
  assert.throws(
    () =>
      teeviPlugin({
        name: "Auth Extension",
        capabilities: ["auth"],
      }),
    /Validation error: The 'auth' capability is enabled/
  )

  // Auth config provided without auth capability
  assert.throws(
    () =>
      teeviPlugin({
        name: "Auth Extension",
        capabilities: ["metadata"],
        auth: {
          required: true,
          methods: [
            {
              type: "oauth",
              authorizeURL: "https://example.com/oauth/authorize",
              clientId: "client-123",
            },
          ],
        },
      }),
    /Validation error: 'auth' configuration is provided/
  )

  // Empty methods array
  assert.throws(
    () =>
      teeviPlugin({
        name: "Auth Extension",
        capabilities: ["auth"],
        auth: {
          required: true,
          methods: [],
        },
      }),
    /Validation error: 'auth\.methods' must be a non-empty array/
  )

  // Credentials method with empty fields
  assert.throws(
    () =>
      teeviPlugin({
        name: "Auth Extension",
        capabilities: ["auth"],
        auth: {
          required: true,
          methods: [{ type: "credentials", fields: [] }],
        },
      }),
    /must define a non-empty 'fields' array/
  )

  // Duplicate field IDs in credentials method
  assert.throws(
    () =>
      teeviPlugin({
        name: "Auth Extension",
        capabilities: ["auth"],
        auth: {
          required: true,
          methods: [
            {
              type: "credentials",
              fields: [
                { id: "token", name: "Token", required: true },
                { id: "token", name: "Duplicate", required: true },
              ],
            },
          ],
        },
      }),
    /Duplicate field id 'token'/
  )

  // Invalid helpURL in credentials method
  assert.throws(
    () =>
      teeviPlugin({
        name: "Auth Extension",
        capabilities: ["auth"],
        auth: {
          required: true,
          methods: [
            {
              type: "credentials",
              fields: [{ id: "token", name: "API Token", required: true }],
              helpURL: "javascript:alert(1)",
            },
          ],
        },
      }),
    /invalid 'helpURL'/
  )

  // Invalid authorizeURL in oauth method
  assert.throws(
    () =>
      teeviPlugin({
        name: "Auth Extension",
        capabilities: ["auth"],
        auth: {
          required: true,
          methods: [
            {
              type: "oauth",
              authorizeURL: "not-a-url",
              clientId: "client-123",
            },
          ],
        },
      }),
    /invalid 'authorizeURL'/
  )

  // Missing clientId in oauth method
  assert.throws(
    () =>
      teeviPlugin({
        name: "Auth Extension",
        capabilities: ["auth"],
        auth: {
          required: true,
          methods: [
            {
              type: "oauth",
              authorizeURL: "https://example.com/oauth/authorize",
              clientId: "   ",
            },
          ],
        },
      }),
    /must define a non-empty 'clientId'/
  )

  // Duplicate method identifiers
  assert.throws(
    () =>
      teeviPlugin({
        name: "Auth Extension",
        capabilities: ["auth"],
        auth: {
          required: false,
          methods: [
            {
              type: "credentials",
              fields: [{ id: "user", name: "User", required: true }],
            },
            {
              type: "credentials",
              fields: [{ id: "token", name: "Token", required: true }],
            },
          ],
        },
      }),
    /Duplicate auth method identifier 'credentials'/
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
    assert.equal(manifest.auth, undefined)
    assert.equal("credentials" in manifest, false)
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

test("writes auth configuration into manifest.json when auth capability is enabled", async () => {
  const tempDir = fs.mkdtempSync(
    path.join(os.tmpdir(), "teevi-vite-auth-test-")
  )
  const originalCwd = process.cwd()

  try {
    fs.mkdirSync(path.join(tempDir, "src"), { recursive: true })

    fs.writeFileSync(
      path.join(tempDir, "package.json"),
      JSON.stringify(
        {
          name: "@example/auth-extension",
          version: "1.0.0",
          type: "module",
        },
        null,
        2
      )
    )

    fs.writeFileSync(
      path.join(tempDir, "src/index.ts"),
      `export default {
  auth: {
    signInWithOAuth: async () => ({ status: "rejected", message: "Not implemented" }),
    signInWithCredentials: async () => ({ status: "rejected", message: "Not implemented" }),
  },
}\n`
    )

    process.chdir(tempDir)

    const authConfig = {
      required: true,
      methods: [
        {
          type: "oauth",
          label: "Sign in with Trakt",
          authorizeURL: "https://trakt.tv/oauth/authorize",
          clientId: "trakt-client-id",
          pkce: false,
        },
        {
          type: "credentials",
          id: "api-token",
          label: "Sign in with API Token",
          fields: [
            {
              id: "token",
              name: "API Token",
              type: "password",
              required: true,
              secret: true,
            },
          ],
          helpURL: "https://example.com/settings/tokens",
        },
      ],
    }

    await build({
      configFile: false,
      logLevel: "silent",
      plugins: [
        teeviPlugin({
          name: "Auth Extension",
          capabilities: ["auth"],
          auth: authConfig,
        }),
      ],
    })

    const manifest = JSON.parse(
      fs.readFileSync(path.join(tempDir, "dist/manifest.json"), "utf-8")
    )
    assert.deepEqual(manifest.capabilities, ["auth"])
    assert.deepEqual(manifest.auth, authConfig)
  } finally {
    process.chdir(originalCwd)
    fs.rmSync(tempDir, { recursive: true, force: true })
  }
})
