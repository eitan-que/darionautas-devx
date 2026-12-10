import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// The repository's root .env is the shared connection seam (a running devnet
// writes INDEXER_URL there). Load it without overriding variables already set;
// secrets such as DEMETER_API_KEY go in frontend/.env.local, never in it.
const rootEnv = path.join(__dirname, "..", ".env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    root: path.join(__dirname, ".."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
