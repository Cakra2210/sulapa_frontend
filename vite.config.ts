import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    port: 5173
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src")
    }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (id.includes("react") || id.includes("scheduler")) return "react-vendor";
            if (id.includes("axios")) return "http-vendor";
            return "vendor";
          }

          if (id.includes("/features/kinerja/")) return "kinerja";
          if (id.includes("/features/dashboard/") || id.includes("/features/auth/")) return "core-pages";
        }
      }
    }
  }
});
