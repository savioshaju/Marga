import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  serverExternalPackages: ["onnxruntime-node","@huggingface/tokenizers"],
  outputFileTracingIncludes: {"/api/rag":["./.language-data/e5/**/*"]},
};
export default config;
