import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  logging: {
    fetches: {
      fullUrl: false,
      hmrRefreshes: false,
    },
  },
};

export default nextConfig;
