import type { RequestHandler } from "msw";

import { activitiesHandlers } from "./activities";
import { authHandlers } from "./auth";
import { closingHandlers } from "./closings";
import { dashboardHandler } from "./dashboard";
import { expenseCategoryHandlers } from "./expense-categories";
import { expensesHandlers } from "./expenses";
import { fixedCostHandlers } from "./fixed-costs";
import { healthHandler } from "./health";
import { inventoryHandlers } from "./inventory";
import { middlewareHandler } from "./middleware";
import { mockControlHandlers } from "./mock-control";
import { salesHandlers } from "./sales";
import { storeHandlers } from "./store";

// 경로는 `*/api/v1/...`로 써요. Node에서는 상대 경로(`/api/v1/...`)가 매칭되지 않아요.
// 순서가 중요해요: 제어 API → 지연·오류 시뮬레이션 → 리소스 핸들러. 슬라이스를 만들 때마다 아래에 추가해요.
export const handlers: RequestHandler[] = [
  ...mockControlHandlers,
  middlewareHandler,
  healthHandler,
  dashboardHandler,
  ...salesHandlers,
  ...expensesHandlers,
  ...expenseCategoryHandlers,
  ...fixedCostHandlers,
  ...inventoryHandlers,
  ...closingHandlers,
  ...activitiesHandlers,
  ...storeHandlers,
  ...authHandlers,
];
