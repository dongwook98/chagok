import { existsSync } from "node:fs";

import { defineConfig } from "prisma/config";

// Prisma 7은 .env를 자동으로 읽지 않아서 직접 읽어요 (CI에서는 환경 변수를 바로 넣어요)
if (existsSync(".env")) process.loadEnvFile(".env");

// `prisma generate`는 DB 없이도 돼요. DB를 쓰는 명령(migrate·db …)에서만 주소가 없다고 알려줘요
const NEEDS_DATABASE = ["migrate", "db", "studio"];
if (!process.env.DATABASE_URL && NEEDS_DATABASE.includes(process.argv[2] ?? "")) {
  console.error("DATABASE_URL이 없어요. apps/api/.env.example을 apps/api/.env로 복사해 주세요.");
  process.exit(1);
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
