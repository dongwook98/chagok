import { http, HttpResponse } from "msw";

import { DashboardQuerySchema, DashboardSchema } from "@chagok/contracts";
import { buildDashboard } from "@chagok/domain";

import { todayKst } from "@/shared/lib";

import { getDb } from "../db";
import { validationErrorResponse } from "../errors";

/** `GET /dashboard?date=&range=` (API-SPEC 5). `date` 생략 시 KST 오늘, `range` 생략 시 7 */
export const dashboardHandler = http.get("*/api/v1/dashboard", ({ request }) => {
  const query = DashboardQuerySchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!query.success) return validationErrorResponse(query.error);

  const { date = todayKst(), range } = query.data;
  // 응답도 계약 스키마로 한 번 더 확인해서, 목업이 계약에서 벗어나지 않게 해요
  return HttpResponse.json(DashboardSchema.parse(buildDashboard(getDb(), { date, range })));
});
