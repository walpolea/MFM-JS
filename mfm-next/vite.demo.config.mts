import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const input = {
  index: fileURLToPath(new URL("./index.html", import.meta.url)),
};

export default defineConfig({
  base: "/mfm-next/",
  define: {
    __MFM_NEXT_DEPLOYED_BASE__: JSON.stringify("/mfm-next/"),
  },
  server: {
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",
    },
  },
  preview: {
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",
    },
  },
  build: {
    outDir: fileURLToPath(new URL("../mfmrocks/public/mfm-next", import.meta.url)),
    emptyOutDir: true,
    rollupOptions: {
      input,
      output: {
        entryFileNames: "assets/[name]-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
});
