import path from "node:path";

import type { NextConfig } from "next";

import { API_ORIGIN } from "./src/shared/config";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Docker 운영 이미지용: server.js와 필요한 파일만 .next/standalone에 모아요.
  output: "standalone",
  // 모노레포라서 워크스페이스 패키지(packages/*)까지 추적하려면 추적 기준을 레포 루트로 둬야 해요 (빌드는 apps/web에서 돌아요).
  outputFileTracingRoot: path.join(process.cwd(), "../.."),
  // @chagok/contracts·@chagok/domain은 빌드 없이 소스(src)를 그대로 가져와요.
  transpilePackages: ["@chagok/contracts", "@chagok/domain"],
  // 브라우저는 같은 출처 /api/v1을 부르고, Next가 API 서버(M1 목업, M2 NestJS)로 넘겨요.
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${API_ORIGIN}/api/v1/:path*` }];
  },
};

export default nextConfig;
