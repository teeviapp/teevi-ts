import path from "node:path"
import { parseArgs } from "node:util"
import * as p from "@clack/prompts"
import pc from "picocolors"
import type {
  AuthMethodType,
  AuthOptions,
  Capability,
  CredentialsPreset,
  ScaffoldOptions,
  StubsData,
} from "./types"
import {
  ALL_AUTH_METHODS,
  ALL_CAPABILITIES,
  ALL_CREDENTIALS_PRESETS,
  DEFAULT_AUTH_METHODS,
  DEFAULT_CAPABILITIES,
  DEFAULT_CREDENTIALS_PRESET,
  DEFAULT_DESCRIPTION,
  DEFAULT_TARGET_DIR,
  detectGitAuthor,
  detectPackageManager,
  getPackageManagerCommands,
  getTargetPathState,
  isValidPackageName,
  normalizeAuthMethods,
  normalizeCapabilities,
  resolveTargetPath,
  toDisplayName,
} from "./utils"
import { scaffoldExtension } from "./scaffold"

export type ParsedCliArgs = {
  targetDir?: string
  packageName?: string
  displayName?: string
  description?: string
  author?: string
  capabilities?: Capability[]
  authMethods?: AuthMethodType[]
  credentialsPreset?: CredentialsPreset
  authRequired?: boolean
  authLifecycle?: boolean
  includeInputs?: boolean
  overwrite: boolean
  yes: boolean
  help: boolean
  version: boolean
}

function parseList<T extends string>(
  raw: string,
  allowed: readonly T[],
  flagName: string
): T[] {
  const items = raw
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)

  if (items.length === 0) {
    throw new Error(`Flag ${flagName} requires at least one value.`)
  }

  const invalid = items.filter((item) => !allowed.includes(item as T))
  if (invalid.length > 0) {
    throw new Error(
      `Invalid value(s) for ${flagName}: ${invalid.join(", ")}. Allowed: ${allowed.join(", ")}.`
    )
  }

  return items as T[]
}

export function parseCliArgs(argv: string[]): ParsedCliArgs {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    strict: true,
    options: {
      name: { type: "string", short: "n" },
      "display-name": { type: "string", short: "d" },
      description: { type: "string" },
      author: { type: "string", short: "a" },
      capabilities: { type: "string", short: "c" },
      "auth-methods": { type: "string" },
      "credentials-preset": { type: "string" },
      "auth-required": { type: "boolean" },
      "auth-optional": { type: "boolean" },
      "auth-lifecycle": { type: "boolean" },
      inputs: { type: "boolean" },
      overwrite: { type: "boolean", default: false },
      yes: { type: "boolean", short: "y", default: false },
      help: { type: "boolean", short: "h", default: false },
      version: { type: "boolean", short: "v", default: false },
    },
  })

  if (values["auth-required"] && values["auth-optional"]) {
    throw new Error(
      "Cannot use --auth-required and --auth-optional at the same time."
    )
  }

  let authRequired: boolean | undefined
  if (values["auth-required"]) authRequired = true
  if (values["auth-optional"]) authRequired = false

  let credentialsPreset: CredentialsPreset | undefined
  if (values["credentials-preset"]) {
    const raw = values["credentials-preset"].trim().toLowerCase()
    if (!ALL_CREDENTIALS_PRESETS.includes(raw as CredentialsPreset)) {
      throw new Error(
        `Invalid value for --credentials-preset: ${raw}. Allowed: ${ALL_CREDENTIALS_PRESETS.join(", ")}.`
      )
    }
    credentialsPreset = raw as CredentialsPreset
  }

  return {
    targetDir: positionals[0],
    packageName: values.name,
    displayName: values["display-name"],
    description: values.description,
    author: values.author,
    capabilities: values.capabilities
      ? normalizeCapabilities(
          parseList(values.capabilities, ALL_CAPABILITIES, "--capabilities")
        )
      : undefined,
    authMethods: values["auth-methods"]
      ? normalizeAuthMethods(
          parseList(values["auth-methods"], ALL_AUTH_METHODS, "--auth-methods")
        )
      : undefined,
    credentialsPreset,
    authRequired,
    authLifecycle: values["auth-lifecycle"],
    includeInputs: values.inputs,
    overwrite: Boolean(values.overwrite),
    yes: Boolean(values.yes),
    help: Boolean(values.help),
    version: Boolean(values.version),
  }
}

export function formatHelp(version: string): string {
  return [
    `${pc.bgCyan(pc.black(" teevi "))} ${pc.bold("create-extension")} ${pc.dim(`v${version}`)}`,
    "",
    `${pc.bold("Usage:")}`,
    "  npm create @teeviapp/extension [target-dir] [options]",
    "  pnpm create @teeviapp/extension [target-dir] [options]",
    "  npx @teeviapp/create-extension [target-dir] [options]",
    "",
    `${pc.bold("Options:")}`,
    "  -n, --name <name>              Package name / extension ID (npm-valid)",
    "  -d, --display-name <name>      Human-readable extension name",
    "      --description <text>       Short extension description",
    "  -a, --author <name>            Extension author",
    "  -c, --capabilities <list>      Comma-separated: metadata,video,feed,live,auth",
    "      --auth-methods <list>      Comma-separated: credentials,oauth",
    "      --credentials-preset <id>  username-password | api-token | server-credentials",
    "      --auth-required            Require sign-in before using extension",
    "      --auth-optional            Make sign-in optional",
    "      --auth-lifecycle           Include refreshSession and signOut hooks",
    "      --inputs                   Include starter user inputs config in vite.config.ts",
    "      --overwrite                Clear target directory if non-empty",
    "  -y, --yes                      Skip prompts and use defaults",
    "  -h, --help                     Show this help message",
    "  -v, --version                  Show CLI version",
    "",
    `${pc.bold("Examples:")}`,
    "  npm create @teeviapp/extension my-extension",
    "  npm create @teeviapp/extension my-extension -- --yes -c metadata,video,auth --auth-methods credentials,oauth",
    "",
  ].join("\n")
}

function handleCancel<T>(value: T): Exclude<T, symbol> {
  if (p.isCancel(value)) {
    p.cancel("Operation cancelled.")
    process.exit(1)
  }
  return value as Exclude<T, symbol>
}

async function resolveInteractiveOptions(
  args: ParsedCliArgs,
  cwd: string
): Promise<ScaffoldOptions> {
  const packageManager = detectPackageManager()

  // 1. Target directory
  let targetDir = args.targetDir?.trim()
  if (!targetDir) {
    const dirInput = handleCancel(
      await p.text({
        message: "Where should we create your extension?",
        placeholder: `./${DEFAULT_TARGET_DIR}`,
        defaultValue: DEFAULT_TARGET_DIR,
        validate: (value) => {
          const trimmed = (value ?? "").trim()
          if (!trimmed) return "Please enter a target directory."
          return undefined
        },
      })
    )
    targetDir = dirInput.trim()
  }

  // 2. Check existing directory / file state
  const { root, defaultPackageName } = resolveTargetPath(cwd, targetDir)
  const targetState = getTargetPathState(root)
  let overwrite = args.overwrite

  if (targetState === "file") {
    p.log.error(
      `Target path ${pc.cyan(targetDir)} already exists and is a file.`
    )
    p.cancel("Cannot scaffold into a file.")
    process.exit(1)
  }

  if (targetState === "non-empty" && !overwrite) {
    const locationLabel =
      targetDir === "."
        ? "Current directory"
        : `Directory "${pc.cyan(targetDir)}"`
    const action = handleCancel(
      await p.select({
        message: `${locationLabel} is not empty. How would you like to proceed?`,
        options: [
          {
            value: "cancel",
            label: "Cancel operation",
            hint: "Keep existing files untouched",
          },
          {
            value: "overwrite",
            label: "Remove existing files and continue",
            hint: "Preserves .git if present",
          },
        ],
      })
    )

    if (action === "cancel") {
      p.cancel("Operation cancelled.")
      process.exit(1)
    }
    overwrite = true
  }

  // 3. Package name / extension ID
  let packageName = args.packageName?.trim()
  if (packageName) {
    if (!isValidPackageName(packageName)) {
      throw new Error(`Invalid package name "${packageName}".`)
    }
  } else {
    const pkgInput = handleCancel(
      await p.text({
        message: "Package name (used as extension ID):",
        placeholder: defaultPackageName,
        initialValue: defaultPackageName,
        validate: (value) => {
          const trimmed = (value ?? "").trim()
          if (!trimmed || !isValidPackageName(trimmed)) {
            return "Must be a valid npm package name (e.g. my-extension or @scope/my-extension)."
          }
          return undefined
        },
      })
    )
    packageName = pkgInput.trim()
  }

  // 4. Display name
  const suggestedDisplayName = toDisplayName(packageName)
  let displayName = args.displayName?.trim()
  if (!displayName) {
    const displayInput = handleCancel(
      await p.text({
        message: "Extension display name:",
        placeholder: suggestedDisplayName,
        initialValue: suggestedDisplayName,
        validate: (value) => {
          if (!(value ?? "").trim()) {
            return "Display name cannot be empty."
          }
          return undefined
        },
      })
    )
    displayName = displayInput.trim()
  }

  // 5. Description
  let description = args.description
  if (description === undefined) {
    const descInput = handleCancel(
      await p.text({
        message: "Description:",
        placeholder: DEFAULT_DESCRIPTION,
        defaultValue: DEFAULT_DESCRIPTION,
      })
    )
    description = descInput.trim()
  }

  // 6. Author
  let author = args.author
  if (author === undefined) {
    const gitAuthor = detectGitAuthor()
    const authorInput = handleCancel(
      await p.text({
        message: "Author:",
        placeholder: gitAuthor || "Your name (optional)",
        defaultValue: gitAuthor,
      })
    )
    author = authorInput.trim()
  }

  // 7. Capabilities
  let capabilities = args.capabilities
  if (!capabilities) {
    const selectedCaps = handleCancel(
      await p.multiselect<Capability>({
        message: `Select capabilities ${pc.dim("(space to toggle, enter to confirm)")}:`,
        initialValues: DEFAULT_CAPABILITIES,
        required: true,
        options: [
          {
            value: "metadata",
            label: "Metadata",
            hint: "Search, show details & episodes",
          },
          {
            value: "video",
            label: "Video",
            hint: "Video streams & mirrors (extends metadata)",
          },
          {
            value: "feed",
            label: "Feed",
            hint: "Home collections & trending (extends metadata)",
          },
          {
            value: "live",
            label: "Live",
            hint: "Live TV channels, EPG & streams",
          },
          {
            value: "auth",
            label: "Authentication",
            hint: "Credentials and/or OAuth 2.0 sign-in",
          },
        ],
      })
    )
    capabilities = normalizeCapabilities(selectedCaps)
  }

  // 8. Full Auth configuration (when auth capability is selected)
  let auth: AuthOptions | undefined
  if (capabilities.includes("auth")) {
    let methods = args.authMethods
    if (!methods) {
      const selectedMethods = handleCancel(
        await p.multiselect<AuthMethodType>({
          message: `Select authentication methods ${pc.dim("(space to toggle)")}:`,
          initialValues: DEFAULT_AUTH_METHODS,
          required: true,
          options: [
            {
              value: "credentials",
              label: "Credentials",
              hint: "Form-based login (username/password, API token)",
            },
            {
              value: "oauth",
              label: "OAuth 2.0",
              hint: "Browser Authorization Code flow with PKCE",
            },
          ],
        })
      )
      methods = normalizeAuthMethods(selectedMethods)
    }

    let credentialsPreset = args.credentialsPreset
    if (methods.includes("credentials") && !credentialsPreset) {
      credentialsPreset = handleCancel(
        await p.select<CredentialsPreset>({
          message: "Select a credentials form preset:",
          initialValue: DEFAULT_CREDENTIALS_PRESET,
          options: [
            {
              value: "username-password",
              label: "Username & Password",
              hint: "Standard account login",
            },
            {
              value: "api-token",
              label: "API Token",
              hint: "Single secret token field",
            },
            {
              value: "server-credentials",
              label: "Server URL + Credentials",
              hint: "Self-hosted server URL, username & password",
            },
          ],
        })
      )
    }

    let required = args.authRequired
    if (required === undefined) {
      required = handleCancel(
        await p.confirm({
          message: "Require users to sign in before using the extension?",
          active: "Required",
          inactive: "Optional",
          initialValue: true,
        })
      )
    }

    let includeLifecycle = args.authLifecycle
    if (includeLifecycle === undefined) {
      includeLifecycle = handleCancel(
        await p.confirm({
          message: "Include session lifecycle hooks (refreshSession, signOut)?",
          active: "Yes",
          inactive: "No",
          initialValue: false,
        })
      )
    }

    auth = {
      required,
      methods,
      ...(credentialsPreset ? { credentialsPreset } : {}),
      includeLifecycle,
    }
  }

  // 9. Optional custom user inputs
  let includeInputs = args.includeInputs
  if (includeInputs === undefined) {
    includeInputs = handleCancel(
      await p.confirm({
        message: "Add custom user inputs (e.g. mirror URL, API key)?",
        active: "Yes",
        inactive: "No",
        initialValue: false,
      })
    )
  }

  return {
    targetDir,
    packageName,
    displayName,
    description,
    author,
    capabilities,
    auth,
    includeInputs,
    overwrite,
    packageManager,
  }
}

function resolveNonInteractiveOptions(
  args: ParsedCliArgs,
  cwd: string
): ScaffoldOptions {
  const packageManager = detectPackageManager()
  const targetDir = args.targetDir?.trim() || DEFAULT_TARGET_DIR
  const { defaultPackageName } = resolveTargetPath(cwd, targetDir)

  const packageName = args.packageName?.trim() || defaultPackageName
  if (!isValidPackageName(packageName)) {
    throw new Error(`Invalid package name "${packageName}".`)
  }

  const displayName = args.displayName?.trim() || toDisplayName(packageName)
  const description = args.description ?? DEFAULT_DESCRIPTION
  const author = args.author ?? detectGitAuthor()
  const capabilities = normalizeCapabilities(
    args.capabilities ?? DEFAULT_CAPABILITIES
  )

  let auth: AuthOptions | undefined
  if (capabilities.includes("auth")) {
    const methods = normalizeAuthMethods(
      args.authMethods ?? DEFAULT_AUTH_METHODS
    )
    auth = {
      required: args.authRequired ?? true,
      methods,
      ...(methods.includes("credentials")
        ? {
            credentialsPreset:
              args.credentialsPreset ?? DEFAULT_CREDENTIALS_PRESET,
          }
        : {}),
      includeLifecycle: args.authLifecycle ?? false,
    }
  }

  return {
    targetDir,
    packageName,
    displayName,
    description,
    author,
    capabilities,
    auth,
    includeInputs: args.includeInputs ?? false,
    overwrite: args.overwrite,
    packageManager,
  }
}

function formatSummaryNote(
  options: ScaffoldOptions,
  root: string,
  cwd: string
): string {
  const relDir = path.relative(cwd, root)
  const { install, run } = getPackageManagerCommands(options.packageManager)

  const details: string[] = [
    `${pc.dim("Package:")}       ${pc.cyan(options.packageName)}`,
    `${pc.dim("Capabilities:")}  ${options.capabilities.map((c) => pc.green(c)).join(pc.dim(", "))}`,
  ]

  if (options.auth) {
    const authBits = [
      options.auth.methods.join(" + "),
      options.auth.required ? "required" : "optional",
      ...(options.auth.includeLifecycle ? ["lifecycle hooks"] : []),
    ]
    details.push(
      `${pc.dim("Auth:")}          ${pc.yellow(authBits.join(", "))}`
    )
  }

  if (options.includeInputs) {
    details.push(
      `${pc.dim("Inputs:")}        ${pc.yellow("starter config in vite.config.ts")}`
    )
  }

  const viteHints: string[] = []
  if (options.auth?.methods.includes("oauth")) {
    viteHints.push("set OAuth authorizeURL/clientId")
  }
  if (options.auth?.methods.includes("credentials")) {
    viteHints.push("review credentials fields")
  }
  if (options.includeInputs) {
    viteHints.push("customize user inputs")
  }
  const viteEditHint =
    viteHints.length > 0
      ? viteHints.join(", ")
      : "configure plugin options, inputs or note"

  const editGuide: string[] = [
    `  ${pc.white("vite.config.ts")}   ${pc.dim("→")} ${viteEditHint}`,
    `  ${pc.white("src/index.ts")}     ${pc.dim("→")} implement extension${options.auth ? " & auth" : ""} methods`,
    `  ${pc.white("public/icon.png")}  ${pc.dim("→")} add an optional extension icon`,
    `  ${pc.white("package.json")}     ${pc.dim("→")} bump SemVer version before each release`,
  ]

  const commands: string[] = []
  if (relDir && relDir !== ".") {
    commands.push(
      `cd ${relDir.includes(" ") ? JSON.stringify(relDir) : relDir}`
    )
  }
  commands.push(install)
  commands.push(`${run} typecheck`)
  commands.push(`${run} build`)

  return [
    ...details,
    "",
    pc.bold("Where to edit:"),
    ...editGuide,
    "",
    pc.bold("Next steps:"),
    ...commands.map((cmd) => `  ${pc.cyan(cmd)}`),
  ].join("\n")
}

export async function runCli(
  argv: string[],
  stubsData: StubsData,
  templateDir: string,
  cwd = process.cwd()
): Promise<void> {
  const args = parseCliArgs(argv)

  if (args.help) {
    console.log(formatHelp(stubsData.versions.cli))
    return
  }

  if (args.version) {
    console.log(stubsData.versions.cli)
    return
  }

  if (args.yes) {
    const options = resolveNonInteractiveOptions(args, cwd)
    const { root } = scaffoldExtension(options, stubsData, templateDir, cwd)
    const relDir = path.relative(cwd, root) || "."
    const { install, run } = getPackageManagerCommands(options.packageManager)

    console.log(
      `${pc.green("✓")} Created Teevi extension ${pc.bold(options.displayName)} (${pc.cyan(options.packageName)}) in ${pc.cyan(relDir)}`
    )
    console.log(
      `  Run: ${relDir !== "." ? `cd ${relDir} && ` : ""}${install} && ${run} build`
    )
    return
  }

  console.log()
  p.intro(
    `${pc.bgCyan(pc.black(" teevi "))} ${pc.bold("create-extension")} ${pc.dim(`v${stubsData.versions.cli}`)}`
  )

  const options = await resolveInteractiveOptions(args, cwd)

  const spinner = p.spinner()
  spinner.start("Scaffolding project files...")
  const { root } = scaffoldExtension(options, stubsData, templateDir, cwd)
  spinner.stop("Project scaffolded!")

  p.note(formatSummaryNote(options, root, cwd), "Your extension is ready")

  p.outro(
    `Docs: ${pc.underline(pc.cyan("https://github.com/teeviapp/teevi-ts/blob/main/docs/getting-started.md"))}`
  )
}
