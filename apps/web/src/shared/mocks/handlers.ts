import { http, HttpResponse, type RequestHandler } from "msw";

import type { Health } from "@chagok/contracts";

// 경로는 `*/api/v1/...`로 써요. Node에서는 상대 경로(`/api/v1/...`)가 매칭되지 않아요.
// 슬라이스를 만들 때마다 여기에 핸들러를 추가해요.
export const handlers: RequestHandler[] = [
  // 개발용 상태 확인. 서버 prefetch + hydrate 경로 확인에 써요.
  http.get("*/api/v1/health", () => {
    const body: Health = { ok: true, serverTime: new Date().toISOString() };
    return HttpResponse.json(body);
  }),
];
