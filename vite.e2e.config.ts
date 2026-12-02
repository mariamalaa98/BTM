import { defineConfig, mergeConfig } from "vite";
import path from "path";
import base from "./vite.config";

// Playwright build: same app, but the Power Apps SDK is swapped for an in-memory Dataverse
// (e2e/mock) so every screen can run outside the Power Apps player.
export default mergeConfig(
  base,
  defineConfig({
    resolve: {
      alias: [
        { find: /^@microsoft\/power-apps\/data$/, replacement: path.resolve(__dirname, "e2e/mock/powerAppsData.js") },
        { find: /^@microsoft\/power-apps\/app$/, replacement: path.resolve(__dirname, "e2e/mock/powerAppsApp.js") },
      ],
    },
    build: { outDir: "dist-e2e", emptyOutDir: true },
    server: { port: 3100, strictPort: true },
    preview: { port: 3100, strictPort: true },
  })
);
