import { execFileSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import type {
  AuthMethodType,
  Capability,
  CredentialsPreset,
  PackageManager,
} from "./types"

export const ALL_CAPABILITIES: readonly Capability[] = [
  "metadata",
  "video",
  "feed",
  "live",
  "auth",
] as const

export const ALL_AUTH_METHODS: readonly AuthMethodType[] = [
  "credentials",
  "oauth",
] as const

export const ALL_CREDENTIALS_PRESETS: readonly CredentialsPreset[] = [
  "username-password",
  "api-token",
  "server-credentials",
] as const

export const DEFAULT_TARGET_DIR = "teevi-extension"
export const DEFAULT_DESCRIPTION = "A Teevi extension"
export const DEFAULT_CAPABILITIES: Capability[] = ["metadata", "video"]
export const DEFAULT_AUTH_METHODS: AuthMethodType[] = ["credentials"]
export const DEFAULT_CREDENTIALS_PRESET: CredentialsPreset = "username-password"

const VALID_PACKAGE_NAME_RE =
  /^(?:@[a-z0-9-*~][a-z0-9-*._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/

export function isValidPackageName(name: string): boolean {
  return VALID_PACKAGE_NAME_RE.test(name)
}

export function toValidPackageName(input: string): string {
  const trimmed = input.trim().toLowerCase()
  if (isValidPackageName(trimmed)) {
    return trimmed
  }

  const sanitized = trimmed
    .replace(/\s+/g, "-")
    .replace(/^[._]+/, "")
    .replace(/[^a-z0-9-~._]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")

  return sanitized && isValidPackageName(sanitized)
    ? sanitized
    : DEFAULT_TARGET_DIR
}

export function toDisplayName(packageName: string): string {
  const unscoped = packageName.includes("/")
    ? packageName.slice(packageName.indexOf("/") + 1)
    : packageName

  const words = unscoped
    .split(/[-_.]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))

  return words.length > 0 ? words.join(" ") : "My Teevi Extension"
}

export function detectPackageManager(
  userAgent = process.env.npm_config_user_agent
): PackageManager {
  if (!userAgent) return "npm"
  const pkgSpec = userAgent.split(" ")[0] ?? ""
  const name = pkgSpec.split("/")[0]
  if (name === "pnpm" || name === "yarn" || name === "bun") {
    return name
  }
  return "npm"
}

export function getPackageManagerCommands(pm: PackageManager): {
  install: string
  run: string
} {
  switch (pm) {
    case "pnpm":
      return { install: "pnpm install", run: "pnpm" }
    case "yarn":
      return { install: "yarn", run: "yarn" }
    case "bun":
      return { install: "bun install", run: "bun run" }
    case "npm":
    default:
      return { install: "npm install", run: "npm run" }
  }
}

export function detectGitAuthor(): string {
  try {
    return execFileSync("git", ["config", "user.name"], {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 1000,
    }).trim()
  } catch {
    return ""
  }
}

export function normalizeCapabilities(
  capabilities: Capability[]
): Capability[] {
  const set = new Set(capabilities)
  return ALL_CAPABILITIES.filter((cap) => set.has(cap))
}

export function normalizeAuthMethods(
  methods: AuthMethodType[]
): AuthMethodType[] {
  const set = new Set(methods)
  return ALL_AUTH_METHODS.filter((method) => set.has(method))
}

export function resolveTargetPath(
  cwd: string,
  targetDir: string
): {
  root: string
  defaultPackageName: string
} {
  const root = path.resolve(cwd, targetDir)
  const dirName = path.basename(root)
  return {
    root,
    defaultPackageName: toValidPackageName(dirName),
  }
}

export function getTargetPathState(
  targetPath: string
): "missing" | "empty" | "non-empty" | "file" {
  if (!fs.existsSync(targetPath)) {
    return "missing"
  }
  const stat = fs.statSync(targetPath)
  if (!stat.isDirectory()) {
    return "file"
  }
  const files = fs.readdirSync(targetPath)
  if (files.length === 0 || (files.length === 1 && files[0] === ".git")) {
    return "empty"
  }
  return "non-empty"
}

export function emptyDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    return
  }
  for (const file of fs.readdirSync(dir)) {
    if (file === ".git") {
      continue
    }
    fs.rmSync(path.resolve(dir, file), { recursive: true, force: true })
  }
}

export function copyRecursive(src: string, dest: string): void {
  const stat = fs.statSync(src)
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true })
    for (const file of fs.readdirSync(src)) {
      copyRecursive(path.resolve(src, file), path.resolve(dest, file))
    }
  } else {
    fs.copyFileSync(src, dest)
  }
}
