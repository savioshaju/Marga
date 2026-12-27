import { existsSync, readdirSync } from "node:fs";
import type { NextConfig } from "next";

/**
 * The addresses that have a page now. A button to a part that is not built yet stays hidden, see components/hasPage.ts.
 * Restart the development server after you add a page.
 */
function pages(folder = "app", address = ""): string[] {
  const inside = readdirSync(folder, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  return [
    ...(existsSync(`${folder}/page.tsx`) ? [address || "/"] : []),
    ...inside.flatMap(({ name }) => pages(`${folder}/${name}`, `${address}/${name}`)),
  ];
}

const nextConfig: NextConfig = {
  serverExternalPackages: ["onnxruntime-node", "@huggingface/tokenizers"],
  outputFileTracingIncludes: { "/api/rag": ["./.language-data/e5/**/*"] },
  poweredByHeader: false,
  devIndicators: false, // the round badge in the corner during development
  env: { MARGA_PAGES: pages().join(" ") },
  // Keep the framework from writing extra files into the project.
  agentRules: false,
  experimental: { agentUpgrade: false },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Only Marga's own pages may ask for the microphone or the camera.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=()" },
        ],
      },
      {
        source: "/:folder(art|fonts)/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
};

export default nextConfig;
