import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // mysql2 utilise des modules natifs de Node : chargé avec require, pas empaqueté.
  serverExternalPackages: ["mysql2"],
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
