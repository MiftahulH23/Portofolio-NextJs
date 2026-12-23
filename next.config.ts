import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A stray lockfile in the user's home directory makes Next infer the wrong workspace root.
  turbopack: { root: __dirname },
  async redirects() {
    // Where the island was before it became the front page.
    return [{ source: "/bengkel", destination: "/", permanent: false }];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
};

export default nextConfig;
