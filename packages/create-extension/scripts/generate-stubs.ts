import { Project, Type } from "ts-morph"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, "../../..")
const coreSrcDir = path.resolve(rootDir, "packages/core/src")
const outputFilePath = path.resolve(__dirname, "../src/stubs.json")

// Read current versions from workspace manifests
const rootPkg = JSON.parse(
  fs.readFileSync(path.resolve(rootDir, "package.json"), "utf-8")
)
const corePkg = JSON.parse(
  fs.readFileSync(path.resolve(rootDir, "packages/core/package.json"), "utf-8")
)
const vitePkg = JSON.parse(
  fs.readFileSync(path.resolve(rootDir, "packages/vite/package.json"), "utf-8")
)
const cliPkg = JSON.parse(
  fs.readFileSync(
    path.resolve(rootDir, "packages/create-extension/package.json"),
    "utf-8"
  )
)

const project = new Project()
project.addSourceFilesAtPaths(`${coreSrcDir}/**/*.d.ts`)

type MethodStub = {
  namespace?: string
  name: string
  args: string[]
  defaultValue: string
}

const stubs: Record<string, MethodStub[]> = {}

function getTypeByName(typeName: string): Type {
  const sourceFile = project.getSourceFileOrThrow((f) => {
    return f.getTypeAlias(typeName) !== undefined
  })
  const typeAlias = sourceFile.getTypeAliasOrThrow(typeName)
  return typeAlias.getType()
}

function extractMethodsFromType(type: Type, namespace?: string): MethodStub[] {
  const methods: MethodStub[] = []
  const properties = type.getProperties()

  for (const prop of properties) {
    const valueDecl = prop.getValueDeclaration()
    if (!valueDecl) continue

    const propType = prop.getTypeAtLocation(valueDecl).getNonNullableType()
    const callSignatures = propType.getCallSignatures()
    if (callSignatures.length > 0) {
      const signature = callSignatures[0]
      const name = prop.getName()
      const args = signature.getParameters().map((p) => p.getName())
      const returnType = signature.getReturnType().getText()
      let defaultValue = 'throw new Error("Not implemented")'

      if (returnType.includes("void") && !returnType.includes("Promise")) {
        defaultValue = ""
      }

      methods.push({
        ...(namespace ? { namespace } : {}),
        name,
        args,
        defaultValue,
      })
    }
  }

  return methods
}

const extensionTypes: Array<{
  key: string
  typeName: string
  namespace?: string
}> = [
  { key: "TeeviMetadataExtension", typeName: "TeeviMetadataExtension" },
  { key: "TeeviVideoExtension", typeName: "TeeviVideoExtension" },
  { key: "TeeviFeedExtension", typeName: "TeeviFeedExtension" },
  { key: "TeeviLiveExtension", typeName: "TeeviLiveExtension" },
  {
    key: "TeeviCredentialsAuthHandler",
    typeName: "TeeviCredentialsAuthHandler",
    namespace: "auth",
  },
  {
    key: "TeeviOAuthHandler",
    typeName: "TeeviOAuthHandler",
    namespace: "auth",
  },
  {
    key: "TeeviAuthLifecycle",
    typeName: "TeeviAuthLifecycle",
    namespace: "auth",
  },
]

for (const { key, typeName, namespace } of extensionTypes) {
  const type = getTypeByName(typeName)
  stubs[key] = extractMethodsFromType(type, namespace)
}

const output = {
  versions: {
    cli: cliPkg.version as string,
    core: corePkg.version as string,
    vite: vitePkg.version as string,
    vitePeer: (vitePkg.peerDependencies?.vite as string) ?? "^8.0.0",
    typescript: (rootPkg.devDependencies?.typescript as string) ?? "^5.6.2",
  },
  stubs,
}

fs.writeFileSync(outputFilePath, JSON.stringify(output, null, 2) + "\n")
console.log(
  `Generated stubs and versions (core ${corePkg.version}, vite ${vitePkg.version}) in ${outputFilePath}`
)
