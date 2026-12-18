import { http, HttpResponse } from "msw";

import { MockScenarioInputSchema } from "@chagok/contracts";

import { getScenario, resetMockDb, setMockScenario } from "../db";
import { validationErrorResponse } from "../errors";

/**
 * 개발 전용 제어 API (M2에는 없어요). 화면 상태를 스크린샷으로 찍거나 테스트할 때 써요.
 * - `GET  /__mock/scenario` 현재 시나리오
 * - `POST /__mock/scenario` `{ "scenario": "default" | "empty" | "error" }`
 * - `POST /__mock/reset` 시드 데이터로 되돌리고 `default`로
 */
export const mockControlHandlers = [
  http.get("*/api/v1/__mock/scenario", () => HttpResponse.json({ scenario: getScenario() })),

  http.post("*/api/v1/__mock/scenario", async ({ request }) => {
    const body: unknown = await request.json().catch(() => null);
    const parsed = MockScenarioInputSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);
    setMockScenario(parsed.data.scenario);
    return HttpResponse.json({ scenario: getScenario() });
  }),

  http.post("*/api/v1/__mock/reset", () => {
    resetMockDb();
    return HttpResponse.json({ scenario: getScenario() });
  }),
];
