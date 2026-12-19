import type { PrismaService } from "../../src/prisma/prisma.service";
import { assertTestDatabaseName } from "../test-env";

/** `_prisma_migrations`를 뺀 모든 테이블을 비워요 (테스트 사이에 호출). `_test` DB가 아니면 거절해요 */
export async function truncateAll(prisma: PrismaService): Promise<void> {
  const [db] = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
  assertTestDatabaseName(db?.name ?? "");

  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (rows.length === 0) return;
  const tables = rows.map((row) => `"public"."${row.tablename}"`).join(", ");
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`);
}
