import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import dts from "vite-plugin-dts";

export default defineConfig(({ command }) => ({
  publicDir: command === "serve" ? "public" : false,
  build: {
    lib: {
      entry: fileURLToPath(new URL("./src/main.ts", import.meta.url)),
      name: "MFM-JS",
      fileName: "mfm",
    },
  },
  plugins: [
    dts({
      entryRoot: "src",
      include: ["src"],
      insertTypesEntry: true,
    }),
  ],
}));
