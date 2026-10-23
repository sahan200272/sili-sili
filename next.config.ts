import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  // Cache Components is off on purpose: it needs the Node.js runtime,
  // and this app runs on Cloudflare Workers. Every page here is live data anyway.
  cacheComponents: false,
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

// Gives `next dev` access to the local D1 database through getCloudflareContext().
initOpenNextCloudflareForDev();
