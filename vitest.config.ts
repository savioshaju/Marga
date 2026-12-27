import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
  },
  resolve: {
    extensions: [".ts", ".tsx", ".js", ".jsx", ".mts", ".mjs", ".json"],
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
