import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "s4.anilist.co",
        pathname: "/file/anilistcdn/media/anime/cover/**",
      },
      {
        protocol: "https",
        hostname: "s4.anilist.co",
        pathname: "/images/**",
      },
    ],
  },
};

export default nextConfig;
