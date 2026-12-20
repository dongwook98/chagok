import { existsSync } from "node:fs";

import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

// 로컬에서는 apps/api/.env의 TEST_DATABASE_URL을 읽어요 (CI는 환경 변수)
if (existsSync(".env")) process.loadEnvFile(".env");

// Nest DI가 쓰는 데코레이터 메타데이터는 esbuild가 만들 수 없어서 SWC로 변환해요
const swcPlugin = swc.vite({
  jsc: {
    target: "es2022",
    parser: { syntax: "typescript", decorators: true },
    transform: { legacyDecorator: true, decoratorMetadata: true },
    keepClassNames: true,
  },
  module: { type: "es6" },
});

export default defineConfig({
  plugins: [swcPlugin],
  test: {
    projects: [
      {
        extends: true,
        test: { name: "unit", include: ["src/**/*.test.ts"] },
      },
      {
        // DB가 필요한 테스트: `pnpm db:up` 필요. 같은 DB를 같이 쓰니까 파일을 순서대로 돌려요
        extends: true,
        test: {
          name: "e2e",
          include: ["test/**/*.e2e.test.ts"],
          globalSetup: ["./test/global-setup.ts"],
          setupFiles: ["./test/setup-env.ts"],
          fileParallelism: false,
          // unit과 같은 그룹(기본 0)이면 e2e 파일끼리도 동시에 돌 때가 있어서 DB가 섞여요. unit이 끝난 뒤 따로 돌려요
          sequence: { groupOrder: 1 },
          testTimeout: 15_000,
          hookTimeout: 30_000,
        },
      },
    ],
  },
});
