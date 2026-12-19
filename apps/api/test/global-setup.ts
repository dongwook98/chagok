import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

import { Client } from "pg";

import { assertTestDatabaseName, DB_GUIDE, describeDatabaseUrl, testDatabaseUrl } from "./test-env";

const require = createRequire(import.meta.url);

/** DB가 안 떠 있을 때 연결을 오래 기다리지 않고, 무엇을 하면 되는지 알려줘요 */
async function assertDatabaseReachable(url: string, label: string): Promise<void> {
  const client = new Client({ connectionString: url, connectionTimeoutMillis: 3000 });
  try {
    await client.connect();
  } catch (error) {
    const reason =
      error instanceof Error
        ? "code" in error
          ? String(error.code)
          : error.message
        : String(error);
    // 원인은 메시지에 풀어 담아서 cause를 붙이지 않아요 (붙이면 테스트 출력이 길어지고 주소가 새요)
    // eslint-disable-next-line preserve-caught-error
    throw new Error(
      ["테스트 DB에 연결할 수 없어요.", DB_GUIDE, `  (주소: ${label}, 원인: ${reason})`].join("\n"),
    );
  } finally {
    await client.end().catch(() => undefined);
  }
}

/** 테스트 DB에 마이그레이션을 적용해요 (이미 적용된 건 건너뛰어요) */
// vitest가 globalSetup의 default export를 요구해서 규칙을 이 줄만 꺼요
// eslint-disable-next-line no-restricted-exports
export default async function setup(): Promise<void> {
  const url = testDatabaseUrl();
  const described = describeDatabaseUrl(url);
  if (!described) {
    // 잘못된 주소를 그대로 찍으면 비밀번호가 보일 수 있어서 주소는 출력하지 않아요
    throw new Error(`TEST_DATABASE_URL 형식이 올바르지 않아요.\n${DB_GUIDE}`);
  }
  assertTestDatabaseName(described.name);
  await assertDatabaseReachable(url, described.label);

  const prismaCli = require.resolve("prisma/build/index.js");
  const result = spawnSync(process.execPath, [prismaCli, "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: url },
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(`테스트 DB 마이그레이션이 실패했어요.\n${result.stdout}\n${result.stderr}`);
  }
}
