import { defineConfig } from "tsdown"

export default defineConfig({
  entry: ["src/index.ts", "src/sandbox.ts"],
  format: ["esm"],
  clean: true,
  dts: true,
  fixedExtension: false,
  publint: true,
})
