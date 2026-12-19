/** e2e가 쓰는 DB 주소. 개발 DB(`DATABASE_URL`)는 건드리지 않아요 */
export function testDatabaseUrl(): string {
  return process.env.TEST_DATABASE_URL ?? "postgresql://chagok:chagok@localhost:5432/chagok_test";
}

export const DB_GUIDE = [
  "  - 먼저 `pnpm db:up`으로 PostgreSQL을 띄워 주세요.",
  "  - `apps/api/.env`(없으면 `apps/api/.env.example`을 복사)의 TEST_DATABASE_URL을 확인해 주세요.",
  "  - `chagok_test` DB가 없으면 `pnpm db:reset`으로 다시 만들어요.",
].join("\n");

/** 주소에서 비밀번호를 뺀 "host/dbname"만 돌려줘요. 형식이 틀리면 `null` (로그에 비밀번호가 새지 않게) */
export function describeDatabaseUrl(url: string): { label: string; name: string } | null {
  try {
    const parsed = new URL(url);
    const name = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
    return { label: `${parsed.host}/${name}`, name };
  } catch {
    return null;
  }
}

/** 테스트는 테이블을 비워요. 이름이 `_test`로 끝나는 DB가 아니면 개발 DB를 지우지 않도록 막아요 */
export function assertTestDatabaseName(name: string): void {
  if (!name.endsWith("_test")) {
    throw new Error(
      `테스트는 이름이 \`_test\`로 끝나는 DB에서만 돌려요 (지금: \`${name}\`). 개발 DB를 지우지 않도록 막았어요. TEST_DATABASE_URL을 확인해 주세요.`,
    );
  }
}
