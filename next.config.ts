import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
    proxyClientMaxBodySize: "20mb",
    serverActions: { bodySizeLimit: "20mb" },
  },
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;