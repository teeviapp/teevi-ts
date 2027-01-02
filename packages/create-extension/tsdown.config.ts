import { defineConfig } from "tsdown"

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  target: "node22",
  clean: true,
  dts: false,
  sourcemap: true,
  minify: false,
  fixedExtension: false,
  deps: {
    alwaysBundle: [/.*/],
    onlyBundle: false,
  },
  publint: true,
})
