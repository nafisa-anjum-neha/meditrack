import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:8080",
      "/actuator": "http://localhost:8080",
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            /* Keep React itself in its own vendor chunk. */
            {
              name: "vendor-react",
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 3,
            },
            /* Charting stack (recharts + its d3/victory deps) split from the rest. */
            {
              name: "vendor-charts",
              test: /[\\/]node_modules[\\/](recharts|d3-|victory-|internmap|delaunator|robust-predicates|robust-scale|robust-orient)[\\/]/,
              priority: 2,
            },
            /* Everything else in node_modules, capped so no chunk exceeds 450 kB. */
            {
              name: "vendor",
              test: /[\\/]node_modules[\\/]/,
              priority: 1,
              maxSize: 450 * 1024,
            },
          ],
        },
      },
    },
  },
});
