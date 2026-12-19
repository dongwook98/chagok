import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

import { Client } from "pg";

import { testDatabaseUrl } from "./test-env";

const require = createRequire(import.meta.url);

/** DB가 안 떠 있을 때 연결을 오래 기다리지 않고, 무엇을 하면 되는지 알려줘요 */
async function assertDatabaseReachable(url: string): Promise<void> {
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
    // 원인은 메시지에 풀어 담아서 cause를 붙이지 않아요 (붙이면 테스트 출력이 길어져요)
    // eslint-disable-next-line preserve-caught-error
    throw new Error(
      [
        "테스트 DB에 연결할 수 없어요.",
        "  - 먼저 `pnpm db:up`으로 PostgreSQL을 띄워 주세요.",
        "  - `chagok_test` DB가 없으면 `pnpm db:reset`으로 다시 만들어요.",
        `  (주소: ${new URL(url).host}${new URL(url).pathname}, 원인: ${reason})`,
      ].join("\n"),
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
  await assertDatabaseReachable(url);

  const prismaCli = require.resolve("prisma/build/index.js");
  const result = spawnSync(process.execPath, [prismaCli, "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: url },
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(`테스트 DB 마이그레이션이 실패했어요.\n${result.stdout}\n${result.stderr}`);
  }
}
