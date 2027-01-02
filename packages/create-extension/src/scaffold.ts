import fs from "node:fs"
import path from "node:path"
import type {
  AuthOptions,
  CredentialsPreset,
  MethodStub,
  ScaffoldOptions,
  StubsData,
} from "./types"
import {
  copyRecursive,
  emptyDir,
  getPackageManagerCommands,
  getTargetPathState,
  normalizeAuthMethods,
  normalizeCapabilities,
} from "./utils"

const RENAME_FILES: Record<string, string> = {
  _gitignore: ".gitignore",
}

const DYNAMIC_ROOT_FILES = new Set([
  "package.json",
  "vite.config.ts",
  "README.md",
  "src",
])

function renderCredentialsFields(preset: CredentialsPreset): string {
  switch (preset) {
    case "api-token":
      return [
        "              {",
        '                id: "apiToken",',
        '                name: "API Token",',
        '                type: "password",',
        '                placeholder: "Paste your API token",',
        "                required: true,",
        "                secret: true,",
        "              },",
      ].join("\n")
    case "server-credentials":
      return [
        "              {",
        '                id: "serverUrl",',
        '                name: "Server URL",',
        '                type: "url",',
        '                placeholder: "https://media.example.com",',
        "                required: true,",
        "              },",
        "              {",
        '                id: "username",',
        '                name: "Username",',
        '                type: "username",',
        "                required: true,",
        "              },",
        "              {",
        '                id: "password",',
        '                name: "Password",',
        '                type: "password",',
        "                required: true,",
        "                secret: true,",
        "              },",
      ].join("\n")
    case "username-password":
    default:
      return [
        "              {",
        '                id: "username",',
        '                name: "Username",',
        '                type: "username",',
        "                required: true,",
        "              },",
        "              {",
        '                id: "password",',
        '                name: "Password",',
        '                type: "password",',
        "                required: true,",
        "                secret: true,",
        "              },",
      ].join("\n")
  }
}

function renderAuthConfig(auth: AuthOptions): string {
  const methods = normalizeAuthMethods(auth.methods)
  const methodBlocks: string[] = []

  if (methods.includes("credentials")) {
    const preset = auth.credentialsPreset ?? "username-password"
    methodBlocks.push(
      [
        "          {",
        "            // TODO: Customize form fields and optional helpURL for your provider",
        '            type: "credentials",',
        "            fields: [",
        renderCredentialsFields(preset),
        "            ],",
        "          },",
      ].join("\n")
    )
  }

  if (methods.includes("oauth")) {
    methodBlocks.push(
      [
        "          {",
        "            // TODO: Replace with your OAuth 2.0 provider endpoints and clientId",
        '            type: "oauth",',
        '            authorizeURL: "https://example.com/oauth/authorize",',
        '            clientId: "your-client-id",',
        '            scopes: ["read"],',
        "            pkce: true,",
        "          },",
      ].join("\n")
    )
  }

  return [
    "      auth: {",
    `        required: ${auth.required},`,
    "        methods: [",
    methodBlocks.join("\n"),
    "        ],",
    "      },",
  ].join("\n")
}

function renderInputsConfig(): string {
  return [
    '      // TODO: Customize user inputs and read them at runtime via Teevi.getInputValueById("<id>")',
    "      inputs: [",
    "        {",
    '          id: "mirrorUrl",',
    '          name: "Preferred Mirror URL",',
    "          required: false,",
    "        },",
    "        // {",
    '        //   id: "apiKey",',
    '        //   name: "API Key",',
    "        //   required: false,",
    "        //   secret: true,",
    "        // },",
    "      ],",
  ].join("\n")
}

export function renderViteConfig(options: ScaffoldOptions): string {
  const capabilities = normalizeCapabilities(options.capabilities)
  const capsLiteral = capabilities.map((c) => JSON.stringify(c)).join(", ")

  const lines = [
    'import { defineConfig } from "vite"',
    'import teevi from "@teeviapp/vite"',
    "",
    "export default defineConfig({",
    "  plugins: [",
    "    teevi({",
    `      name: ${JSON.stringify(options.displayName)},`,
    `      capabilities: [${capsLiteral}],`,
  ]

  if (options.includeInputs) {
    lines.push(renderInputsConfig())
  }

  if (capabilities.includes("auth") && options.auth) {
    lines.push(renderAuthConfig(options.auth))
  }

  lines.push("    }),", "  ],", "})", "")
  return lines.join("\n")
}

function formatMethod(method: MethodStub, indent: string): string {
  const isThrow = method.defaultValue.includes("throw")
  const body = method.defaultValue
    ? isThrow
      ? method.defaultValue
      : `return ${method.defaultValue}`
    : ""
  return `${indent}${method.name}: async (${method.args.join(", ")}) => {\n${indent}  ${body}\n${indent}},`
}

export function renderIndexTs(
  options: ScaffoldOptions,
  stubsData: StubsData
): string {
  const capabilities = normalizeCapabilities(options.capabilities)

  // TeeviVideoExtension and TeeviFeedExtension already extend TeeviMetadataExtension
  const hasMetadataSubinterface =
    capabilities.includes("video") || capabilities.includes("feed")

  const selectedTypes: string[] = []
  if (capabilities.includes("metadata") && !hasMetadataSubinterface) {
    selectedTypes.push("TeeviMetadataExtension")
  }
  if (capabilities.includes("video")) {
    selectedTypes.push("TeeviVideoExtension")
  }
  if (capabilities.includes("feed")) {
    selectedTypes.push("TeeviFeedExtension")
  }
  if (capabilities.includes("live")) {
    selectedTypes.push("TeeviLiveExtension")
  }
  if (capabilities.includes("auth")) {
    selectedTypes.push("TeeviAuthExtension")
  }

  if (selectedTypes.length === 0) {
    selectedTypes.push("TeeviMetadataExtension")
  }

  const stubKeys: string[] = []
  for (const typeName of selectedTypes) {
    if (typeName === "TeeviAuthExtension") {
      const authMethods = normalizeAuthMethods(
        options.auth?.methods ?? ["credentials"]
      )
      if (authMethods.includes("credentials")) {
        stubKeys.push("TeeviCredentialsAuthHandler")
      }
      if (authMethods.includes("oauth")) {
        stubKeys.push("TeeviOAuthHandler")
      }
      if (options.auth?.includeLifecycle) {
        stubKeys.push("TeeviAuthLifecycle")
      }
    } else {
      stubKeys.push(typeName)
    }
  }

  const allMethods: MethodStub[] = []
  const seenMethods = new Set<string>()

  for (const key of stubKeys) {
    for (const method of stubsData.stubs[key] ?? []) {
      const uniqueKey = method.namespace
        ? `${method.namespace}.${method.name}`
        : method.name
      if (!seenMethods.has(uniqueKey)) {
        seenMethods.add(uniqueKey)
        allMethods.push(method)
      }
    }
  }

  const topLevelMembers: string[] = []
  const namespacedGroups = new Map<string, MethodStub[]>()

  for (const method of allMethods) {
    if (method.namespace) {
      const group = namespacedGroups.get(method.namespace) ?? []
      group.push(method)
      namespacedGroups.set(method.namespace, group)
    } else {
      topLevelMembers.push(formatMethod(method, "  "))
    }
  }

  for (const [namespace, group] of namespacedGroups) {
    const nested = group.map((m) => formatMethod(m, "    ")).join("\n\n")
    topLevelMembers.push(`  ${namespace}: {\n${nested}\n  },`)
  }

  const extensionImports = selectedTypes.join(", ")
  const extensionType = selectedTypes.join(" & ")

  return [
    `import type { ${extensionImports} } from "@teeviapp/core"`,
    "",
    "export default {",
    topLevelMembers.join("\n\n"),
    `} satisfies ${extensionType}`,
    "",
  ].join("\n")
}

export function renderPackageJson(
  options: ScaffoldOptions,
  stubsData: StubsData,
  templateDir: string
): string {
  const pkg = JSON.parse(
    fs.readFileSync(path.join(templateDir, "package.json"), "utf-8")
  ) as {
    name: string
    version: string
    private: boolean
    description: string
    author: string
    type: string
    scripts: Record<string, string>
    dependencies: Record<string, string>
    devDependencies: Record<string, string>
  }

  pkg.name = options.packageName
  pkg.description = options.description
  pkg.author = options.author
  pkg.dependencies["@teeviapp/core"] = `^${stubsData.versions.core}`
  pkg.devDependencies["@teeviapp/vite"] = `^${stubsData.versions.vite}`
  pkg.devDependencies.vite = stubsData.versions.vitePeer
  pkg.devDependencies.typescript = stubsData.versions.typescript

  return JSON.stringify(pkg, null, 2) + "\n"
}

export function renderReadme(
  options: ScaffoldOptions,
  templateDir: string
): string {
  const { install, run } = getPackageManagerCommands(options.packageManager)
  const raw = fs.readFileSync(path.join(templateDir, "README.md"), "utf-8")
  return raw
    .replaceAll("<%= displayName %>", options.displayName)
    .replaceAll("<%= description %>", options.description)
    .replaceAll("<%= installCommand %>", install)
    .replaceAll("<%= runCommand %>", run)
}

export function scaffoldExtension(
  options: ScaffoldOptions,
  stubsData: StubsData,
  templateDir: string,
  cwd = process.cwd()
): { root: string } {
  const root = path.resolve(cwd, options.targetDir)
  const targetState = getTargetPathState(root)

  if (targetState === "file") {
    throw new Error(
      `Target path "${options.targetDir}" already exists and is a file.`
    )
  }

  if (targetState === "non-empty") {
    if (!options.overwrite) {
      throw new Error(
        `Target directory "${options.targetDir}" is not empty. Pass --overwrite to clear it.`
      )
    }
    emptyDir(root)
  } else if (targetState === "missing") {
    fs.mkdirSync(root, { recursive: true })
  }

  // Copy static root files from template
  for (const file of fs.readdirSync(templateDir)) {
    if (DYNAMIC_ROOT_FILES.has(file)) continue
    const targetName = RENAME_FILES[file] ?? file
    copyRecursive(path.join(templateDir, file), path.join(root, targetName))
  }

  // Ensure empty public directory exists for optional icon.png
  fs.mkdirSync(path.join(root, "public"), { recursive: true })

  // Copy any static files inside template/src (excluding index.ts)
  const templateSrcDir = path.join(templateDir, "src")
  const targetSrcDir = path.join(root, "src")
  fs.mkdirSync(targetSrcDir, { recursive: true })

  if (fs.existsSync(templateSrcDir)) {
    for (const file of fs.readdirSync(templateSrcDir)) {
      if (file === "index.ts") continue
      copyRecursive(
        path.join(templateSrcDir, file),
        path.join(targetSrcDir, file)
      )
    }
  }

  // Write generated files
  fs.writeFileSync(
    path.join(root, "package.json"),
    renderPackageJson(options, stubsData, templateDir)
  )
  fs.writeFileSync(path.join(root, "vite.config.ts"), renderViteConfig(options))
  fs.writeFileSync(
    path.join(root, "src", "index.ts"),
    renderIndexTs(options, stubsData)
  )
  fs.writeFileSync(
    path.join(root, "README.md"),
    renderReadme(options, templateDir)
  )

  return { root }
}
