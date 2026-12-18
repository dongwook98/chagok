import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach } from "vitest";

import { handlers, resetMockDb } from "@/shared/mocks";

/**
 * 목업 API 핸들러(`shared/mocks`)를 그대로 쓰는 msw 서버를 테스트 파일에 붙여요.
 * 테스트 파일 맨 위에서 한 번 부르면 `listen`/`close`와 테스트마다 시드 DB 초기화를 맡아줘요.
 * 특정 테스트에서만 다른 응답이 필요하면 반환된 `server.use(...)`로 덮어써요 (`resetHandlers`는 자동).
 * `onUnhandledRequest: "error"`라서 핸들러가 없는 요청은 테스트가 실패해요.
 */
export function setupMockApi() {
  const server = setupServer(...handlers);
  beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
  beforeEach(() => resetMockDb());
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());
  return server;
}
