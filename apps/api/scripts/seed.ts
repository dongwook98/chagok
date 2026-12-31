// 개발 시드: `pnpm db:seed` (apps/api). 데모 계정과 약 30일치 카페 데이터를 개발 DB에 넣어요.
import { existsSync } from "node:fs";

import { PrismaPg } from "@prisma/adapter-pg";

import { DEMO_ACCOUNT_EMAIL } from "@chagok/contracts";

import { PrismaClient } from "../src/generated/prisma/client";
import { DEMO_PASSWORD, seedDemoAccount } from "../src/seed/demo-seed";

if (existsSync(".env")) process.loadEnvFile(".env");

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL이 없어요. apps/api/.env.example을 apps/api/.env로 복사해 주세요.");
  process.exit(1);
}

async function main(): Promise<void> {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const result = await seedDemoAccount(prisma);
    const { counts } = result;
    console.log(`데모 매장을 만들었어요: ${result.storeName} (다시 실행하면 새로 만들어요)`);
    console.log(
      `  매출 ${counts.sales}건 · 지출 ${counts.expenses}건 · 월 고정비 ${counts.fixedCosts}건 · 재고 ${counts.inventoryItems}품목(조정 ${counts.stockAdjustments}건) · 마감 ${counts.closings}건 · 운영 기록 ${counts.activities}건`,
    );
    console.log(`  로그인: ${DEMO_ACCOUNT_EMAIL} / ${DEMO_PASSWORD}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
