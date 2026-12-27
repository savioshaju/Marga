import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3210";
export default defineConfig({
  testDir: "./tests",
  use: { baseURL, channel: "chrome" },
  webServer: { command: "npm run dev -- --port 3210", url: baseURL, reuseExistingServer: true }
});
