import { http, HttpResponse } from "msw";

import type { Health } from "@chagok/contracts";

/** 개발용 상태 확인. 서버 prefetch + hydrate 경로 확인에 써요. */
export const healthHandler = http.get("*/api/v1/health", () => {
  const body: Health = { ok: true, serverTime: new Date().toISOString() };
  return HttpResponse.json(body);
});
