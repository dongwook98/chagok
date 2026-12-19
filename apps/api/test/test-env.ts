/** e2e가 쓰는 DB 주소. 개발 DB(`DATABASE_URL`)는 건드리지 않아요 */
export function testDatabaseUrl(): string {
  return process.env.TEST_DATABASE_URL ?? "postgresql://chagok:chagok@localhost:5432/chagok_test";
}
