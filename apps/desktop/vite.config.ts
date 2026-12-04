import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // The renderer imports TS source from the workspace packages directly.
  server: { port: 5173, strictPort: true },
  build: { outDir: "dist", target: "chrome120" },
});
