
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  server: { port: 5174, strictPort: true },
  plugins: [react()],

  build: {
    outDir: "dist",
    sourcemap: true,
    emptyOutDir: true,
  },

  // Important: base path pour les assets
  base: "./",
});


