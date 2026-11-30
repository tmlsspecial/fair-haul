import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Settlement photos and PDFs from phones can be a few MB.
    serverActions: { bodySizeLimit: "12mb" },
  },
  poweredByHeader: false,
  // One address for the site: www.fairhaul.net forwards to fairhaul.net.
  async redirects() {
    return [{ source: "/:path*", has: [{ type: "host", value: "www.fairhaul.net" }], destination: "https://fairhaul.net/:path*", permanent: true }];
  },
};

export default nextConfig;
