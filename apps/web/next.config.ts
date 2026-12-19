import type { NextConfig } from "next";

import { API_ORIGIN } from "./src/shared/config";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // @chagok/contracts·@chagok/domain은 빌드 없이 소스(src)를 그대로 가져와요.
  transpilePackages: ["@chagok/contracts", "@chagok/domain"],
  // 브라우저는 같은 출처 /api/v1을 부르고, Next가 API 서버(M1 목업, M2 NestJS)로 넘겨요.
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${API_ORIGIN}/api/v1/:path*` }];
  },
};

export default nextConfig;
