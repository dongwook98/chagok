import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // @chagok/contracts는 빌드 없이 소스(src)를 그대로 가져와요
  transpilePackages: ["@chagok/contracts"],
};

export default nextConfig;
