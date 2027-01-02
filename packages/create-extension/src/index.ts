#!/usr/bin/env node
import path from "node:path"
import { fileURLToPath } from "node:url"
import pc from "picocolors"
import data from "./stubs.json" with { type: "json" }
import { runCli } from "./cli"
import type { StubsData } from "./types"

const stubsData = data as unknown as StubsData
const templateDir = path.resolve(
  fileURLToPath(import.meta.url),
  "../../template"
)

runCli(process.argv.slice(2), stubsData, templateDir).catch(
  (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`${pc.red("✖")} ${message}`)
    process.exitCode = 1
  }
)
