import type { NextConfig } from "next";

/** Addresses of the old pay site. Links to them (old posts, bookmarks) land on the home page. Temporary redirects. */
const OLD_PATHS = [
  "/rankings",
  "/search",
  "/me",
  "/for-carriers",
  "/disputes",
  "/privacy",
  "/terms",
  "/signup/:path*",
  "/upload/:path*",
  "/stars/:path*",
  "/carriers/:path*",
  "/admin/:path*",
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    return [
      // One address for the site: www.fairhaul.net forwards to fairhaul.net.
      { source: "/:path*", has: [{ type: "host", value: "www.fairhaul.net" }], destination: "https://fairhaul.net/:path*", permanent: true },
      ...OLD_PATHS.map((source) => ({ source, destination: "/", permanent: false })),
    ];
  },
};

export default nextConfig;
