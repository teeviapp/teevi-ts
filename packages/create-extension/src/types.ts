export type Capability = "metadata" | "video" | "feed" | "live" | "auth"

export type AuthMethodType = "credentials" | "oauth"

export type CredentialsPreset =
  | "username-password"
  | "api-token"
  | "server-credentials"

export type PackageManager = "npm" | "pnpm" | "yarn" | "bun"

export type AuthOptions = {
  required: boolean
  methods: AuthMethodType[]
  credentialsPreset?: CredentialsPreset
  includeLifecycle: boolean
}

export type ScaffoldOptions = {
  targetDir: string
  packageName: string
  displayName: string
  description: string
  author: string
  capabilities: Capability[]
  auth?: AuthOptions
  includeInputs: boolean
  overwrite: boolean
  packageManager: PackageManager
}

export type MethodStub = {
  namespace?: string
  name: string
  args: string[]
  defaultValue: string
}

export type StubsData = {
  versions: {
    cli: string
    core: string
    vite: string
    vitePeer: string
    typescript: string
  }
  stubs: Record<string, MethodStub[]>
}
