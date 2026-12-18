import type { RequestHandler } from "msw";

import { dashboardHandler } from "./dashboard";
import { healthHandler } from "./health";
import { middlewareHandler } from "./middleware";
import { mockControlHandlers } from "./mock-control";

// 경로는 `*/api/v1/...`로 써요. Node에서는 상대 경로(`/api/v1/...`)가 매칭되지 않아요.
// 순서가 중요해요: 제어 API → 지연·오류 시뮬레이션 → 리소스 핸들러. 슬라이스를 만들 때마다 아래에 추가해요.
export const handlers: RequestHandler[] = [
  ...mockControlHandlers,
  middlewareHandler,
  healthHandler,
  dashboardHandler,
];
