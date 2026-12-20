import { delay, http } from "msw";

import { getScenario } from "../db";
import { errorResponse, parseErrorCode } from "../errors";
import { isDemoRequest } from "./auth";

/** 응답 지연 300~600ms (API-SPEC). 로딩 상태가 가려지지 않게 해요. 테스트(`NODE_ENV=test`)에서는 0이에요 */
export function latencyMs(): number {
  if (process.env.NODE_ENV === "test") return 0;
  return 300 + Math.floor(Math.random() * 301);
}

/** 둘러보기 세션이 보낸 쓰기 요청인지 (api의 `AuthGuard`와 같은 규칙: `/auth/*`는 공개 엔드포인트라 건너뛰어요) */
function isDemoWrite(request: Request, url: URL): boolean {
  if (request.method === "GET" || request.method === "HEAD" || request.method === "OPTIONS") {
    return false;
  }
  if (url.pathname.includes("/api/v1/auth/")) return false;
  return isDemoRequest(request);
}

/**
 * 모든 `/api/v1/*` 요청이 가장 먼저 지나가요. 응답을 만들지 않고 돌려주면(`undefined`) 다음 핸들러로 넘어가요.
 * - 지연 300~600ms
 * - `?__error=<CODE>`면 그 코드의 오류 envelope (`1` 등 코드가 아니면 `INTERNAL`)
 * - `error` 시나리오면 모든 호출이 `INTERNAL` 500
 * - 둘러보기 세션의 쓰기(GET·HEAD 외)는 `DEMO_READ_ONLY` 403. 인증 엔드포인트(`/auth/*`: 로그인·가입·로그아웃)는 api처럼 제외해요
 * `/__mock/*`(시나리오 전환·초기화)은 지연·오류 없이 항상 통과해요.
 */
export const middlewareHandler = http.all("*/api/v1/*", async ({ request }) => {
  const url = new URL(request.url);
  if (url.pathname.includes("/api/v1/__mock/")) return undefined;

  const ms = latencyMs();
  if (ms > 0) await delay(ms);

  const forced = url.searchParams.get("__error");
  if (forced !== null) return errorResponse(parseErrorCode(forced));
  if (getScenario() === "error") return errorResponse("INTERNAL");
  if (isDemoWrite(request, url)) return errorResponse("DEMO_READ_ONLY");
  return undefined;
});
