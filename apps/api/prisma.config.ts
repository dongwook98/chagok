import { existsSync } from "node:fs";

import { defineConfig } from "prisma/config";

// Prisma 7은 .env를 자동으로 읽지 않아서 직접 읽어요 (CI에서는 환경 변수를 바로 넣어요)
if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
