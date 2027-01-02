import type { NextConfig } from "next";

function getStorageRemotePatterns() {
  const rawUrl = process.env.SUPABASE_URL?.trim();

  if (!rawUrl) {
    return [];
  }

  try {
    const url = new URL(rawUrl);

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return [];
    }

    const basePath = url.pathname.replace(/\/+$/, "");

    return [
      {
        protocol:
          url.protocol === "https:" ? ("https" as const) : ("http" as const),
        hostname: url.hostname,
        port: url.port,
        pathname: `${basePath}/storage/v1/object/public/**`,
      },
    ];
  } catch {
    return [];
  }
}

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: getStorageRemotePatterns(),
  },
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
