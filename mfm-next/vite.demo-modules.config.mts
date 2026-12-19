import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  base: "/mfm-next/",
  build: {
    outDir: fileURLToPath(new URL("../mfmrocks/public/mfm-next", import.meta.url)),
    emptyOutDir: false,
    lib: {
      entry: {
        "mfm-next-api": fileURLToPath(new URL("./src/main.ts", import.meta.url)),
        "demo-custom-elements": fileURLToPath(new URL("./demo/custom-elements.ts", import.meta.url)),
        "demo-mfmjs-elements": fileURLToPath(new URL("./demo/mfmjs-elements.ts", import.meta.url)),
      },
      formats: ["es"],
    },
    rollupOptions: {
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
});
