import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Settlement photos and PDFs from phones can be a few MB.
    serverActions: { bodySizeLimit: "12mb" },
  },
  poweredByHeader: false,
};

export default nextConfig;
