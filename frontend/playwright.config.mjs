import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4180";
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.mjs",
  reporter: "line",
  workers: 1,
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  webServer: { command: "node tests/serve.mjs", url: baseURL, reuseExistingServer: false },
});
