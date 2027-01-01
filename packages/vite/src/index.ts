import type { Plugin } from "vite"
import {
  writeFileSync,
  mkdirSync,
  readFileSync,
  existsSync,
  copyFileSync,
} from "fs"
import path from "path"
import pc from "picocolors"
import crypto from "crypto"
import type { OutputAsset, OutputChunk } from "rollup"
import { fileURLToPath } from "url"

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
  /**
   * Whether the input value is sensitive (e.g., password, API token) and should be masked in the UI.
   */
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
  /**
   * Whether the field value is sensitive (e.g., password, API token) and should be masked in the UI.
   * Defaults to `true` on the host when `type` is `"password"`.
   */
  secret?: boolean
  /**
   * Semantic hint for keyboard layout and AutoFill in the host UI.
   */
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
      /**
       * Optional help link shown in the sign-in UI (e.g., where to generate an API token).
       */
      helpURL?: string
    }
  | {
      type: "oauth"
      id?: string
      label?: string
      authorizeURL: string
      clientId: string
      scopes?: string[]
      /**
       * Whether the host should generate a PKCE S256 code verifier/challenge.
       * Defaults to `true`.
       */
      pkce?: boolean
      /**
       * Additional query parameters appended to `authorizeURL`.
       */
      queryParams?: Record<string, string>
    }

export type TeeviAuthConfig = {
  /**
   * Whether the user must sign in before using the extension.
   */
  required: boolean
  /**
   * One or more authentication methods supported by the extension, ordered by UI preference.
   */
  methods: [TeeviAuthMethod, ...TeeviAuthMethod[]]
}

/**
 * Configuration options for the Teevi plugin.
 */
export type TeeviPluginConfig = {
  /**
   * The name of the plugin.
   */
  name: string

  /**
   * The entry point file of the extension.
   * This is optional.
   * Default is src/index.ts.
   */
  entry?: string

  /**
   * Whether to minify the output.
   * This is optional.
   * Default is true.
   */
  minify?: boolean

  /**
   * The directory where assets are stored.
   * This is optional.
   * Default is "public".
   */
  assetsDir?: string

  /**
   * The icon resource name.
   * This is optional.
   * Default is "icon.png".
   */
  iconResourceName?: string

  /**
   * Extension capabilities.
   */
  capabilities: TeeviExtensionCapability[]

  /**
   * Extension inputs.
   */
  inputs?: TeeviExtensionInput[]

  /**
   * Authentication configuration. Required when `"auth"` is included in `capabilities`.
   */
  auth?: TeeviAuthConfig

  /**
   * Optional note for the extension.
   * This can be used to provide additional information about the extension.
   */
  note?: string
}

type PackageJson = {
  homepage?: string
  name: string
  version: string
  description?: string
  author?: string
}

type Manifest = {
  id: string
  name: string
  version: string
  description: string
  author: string
  homepage?: string
  hash: string
  capabilities: TeeviExtensionCapability[]
  iconResourceName: string
  inputs: TeeviExtensionInput[]
  auth?: TeeviAuthConfig
  note?: string
  sdkVersion?: string
}

function log(message: string): void {
  console.log(`${pc.cyan("teevi")} ${message}`)
}

function error(message: string): void {
  console.error(`${pc.cyan("teevi")} ${pc.red(message)}`)
}

function failValidation(message: string): never {
  error(message)
  throw new Error(message)
}

function isValidHttpURL(value: string): boolean {
  try {
    const parsed = new URL(value)
    return parsed.protocol === "https:" || parsed.protocol === "http:"
  } catch {
    return false
  }
}

function validateAuthConfig(config: TeeviPluginConfig): void {
  const hasAuthCapability = config.capabilities.includes("auth")

  if (hasAuthCapability && !config.auth) {
    failValidation(
      "Validation error: The 'auth' capability is enabled, but 'auth' configuration is missing in the plugin configuration."
    )
  }

  if (!hasAuthCapability && config.auth) {
    failValidation(
      "Validation error: 'auth' configuration is provided, but the 'auth' capability is not enabled in 'capabilities'."
    )
  }

  if (!config.auth) {
    return
  }

  if (typeof config.auth.required !== "boolean") {
    failValidation("Validation error: 'auth.required' must be a boolean.")
  }

  if (!Array.isArray(config.auth.methods) || config.auth.methods.length === 0) {
    failValidation(
      "Validation error: 'auth.methods' must be a non-empty array."
    )
  }

  const seenMethodIds = new Set<string>()

  for (const method of config.auth.methods) {
    if (method.id !== undefined && method.id.trim().length === 0) {
      failValidation(
        "Validation error: 'auth.methods[].id' must be a non-empty string when provided."
      )
    }

    const effectiveId = method.id?.trim() ?? method.type
    if (seenMethodIds.has(effectiveId)) {
      failValidation(
        `Validation error: Duplicate auth method identifier '${effectiveId}' in 'auth.methods'.`
      )
    }
    seenMethodIds.add(effectiveId)

    if (method.type === "credentials") {
      if (!Array.isArray(method.fields) || method.fields.length === 0) {
        failValidation(
          `Validation error: Auth method '${effectiveId}' must define a non-empty 'fields' array.`
        )
      }

      const seenFieldIds = new Set<string>()
      for (const field of method.fields) {
        const fieldId = field.id?.trim() ?? ""
        if (fieldId.length === 0) {
          failValidation(
            `Validation error: Auth method '${effectiveId}' contains a field with an empty 'id'.`
          )
        }
        if (seenFieldIds.has(fieldId)) {
          failValidation(
            `Validation error: Duplicate field id '${fieldId}' in auth method '${effectiveId}'.`
          )
        }
        seenFieldIds.add(fieldId)

        if (typeof field.name !== "string" || field.name.trim().length === 0) {
          failValidation(
            `Validation error: Field '${fieldId}' in auth method '${effectiveId}' must define a non-empty 'name'.`
          )
        }
      }

      if (method.helpURL !== undefined && !isValidHttpURL(method.helpURL)) {
        failValidation(
          `Validation error: Auth method '${effectiveId}' has an invalid 'helpURL'. Expected an http(s) URL.`
        )
      }
    } else if (method.type === "oauth") {
      if (
        typeof method.authorizeURL !== "string" ||
        !isValidHttpURL(method.authorizeURL)
      ) {
        failValidation(
          `Validation error: Auth method '${effectiveId}' has an invalid 'authorizeURL'. Expected an http(s) URL.`
        )
      }
      if (
        typeof method.clientId !== "string" ||
        method.clientId.trim().length === 0
      ) {
        failValidation(
          `Validation error: Auth method '${effectiveId}' must define a non-empty 'clientId'.`
        )
      }
    } else {
      failValidation(
        `Validation error: Unsupported auth method type '${String((method as { type?: unknown }).type)}'.`
      )
    }
  }
}

export default function teeviPlugin(config: TeeviPluginConfig): Plugin {
  validateAuthConfig(config)

  log("Reading package.json...")

  const fileName = `main.js`

  return {
    name: "@teeviapp/vite:generate:build",
    apply: "build",

    config() {
      log("Setting build configuration...")
      return {
        build: {
          lib: {
            entry: config.entry ?? "src/index.ts",
            name: "teevi",
            fileName: () => fileName,
            formats: ["iife"],
          },
          minify: config.minify ?? true,
          outDir: `dist`,
          copyPublicDir: false,
        },
        publicDir: config.assetsDir ?? "public",
      }
    },

    writeBundle(options, bundle) {
      // Calculate hash from bundle
      log("Calculating hash...")
      const bundleFileHash = calculateBundleHash(bundle[fileName])
      if (!bundleFileHash) {
        error(`No ${fileName} found in bundle`)
        return
      }

      log("Generating manifest...")
      const manifest = createManifest({
        config: config,
        bundleFileHash: bundleFileHash,
      })

      if (!options.dir) {
        error("No output directory specified")
        return
      }

      try {
        const outputDir = path.resolve(options.dir)
        mkdirSync(outputDir, { recursive: true })

        // Write manifest.json
        writeFileSync(
          path.join(outputDir, "manifest.json"),
          JSON.stringify(manifest, null, 2)
        )
        log(
          `${pc.green("Manifest written to")} ${pc.gray(
            path.basename(outputDir)
          )}/${pc.cyan("manifest.json")}`
        )

        // Write icon resource if it exists
        const iconResourceName = config.iconResourceName ?? "icon.png"
        const iconSourcePath = path.join(
          config.assetsDir ?? "public",
          iconResourceName
        )

        if (existsSync(iconSourcePath)) {
          const iconDestPath = path.join(outputDir, iconResourceName)
          copyFileSync(iconSourcePath, iconDestPath)
          log(
            `${pc.green("Icon resource copied to")} ${pc.gray(
              path.basename(outputDir)
            )}/${pc.cyan(iconResourceName)}`
          )
        }
      } catch (e) {
        error("Failed to write manifest.json")
        console.error(e)
      }
    },
  }
}

function readPackageJson(path: string): PackageJson {
  try {
    const content = readFileSync(path, "utf-8")
    return JSON.parse(content)
  } catch (e) {
    error("Failed to read package.json")
    console.error(e)
    throw e
  }
}

function calculateBundleHash(
  bundle: OutputAsset | OutputChunk
): string | undefined {
  if (bundle && bundle.type === "chunk" && bundle.code) {
    const hash = crypto.createHash("sha256")
    hash.update(bundle.code)
    return hash.digest("hex")
  } else {
    return undefined
  }
}

function createManifest(options: {
  config: TeeviPluginConfig
  bundleFileHash: string
}): Manifest {
  const { config, bundleFileHash } = options
  const extensionPackage = readPackageJson("./package.json")
  const sdkVersion = readPackageJson(
    path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../package.json"
    )
  ).version

  return {
    id: extensionPackage.name,
    name: config.name,
    version: extensionPackage.version,
    description:
      extensionPackage.description ?? "Third-party extension for Teevi",
    author: extensionPackage.author ?? "Unknown",
    hash: bundleFileHash,
    capabilities: [...new Set(config.capabilities)],
    homepage: extensionPackage.homepage,
    iconResourceName: config.iconResourceName ?? "icon.png",
    inputs: config.inputs ?? [],
    auth: config.auth,
    note: config.note,
    sdkVersion: sdkVersion,
  } satisfies Manifest
}
