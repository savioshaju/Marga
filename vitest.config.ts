import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    // The browser tests under language-demo and the node:test file have their own runners.
    include: ["lib/**/*.test.ts"],
  },
  resolve: {
    extensions: [".ts", ".tsx", ".js", ".jsx", ".mts", ".mjs", ".json"],
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
