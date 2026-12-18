import { describe, expect, it } from "vitest";

import { dashboardKeys, dashboardQueries } from "./dashboard.queries";

describe("dashboardKeys", () => {
  it("['dashboard', date, { range }] 모양이고 all이 prefix예요", () => {
    expect(dashboardKeys.detail("2026-12-18", 7)).toEqual([
      "dashboard",
      "2026-12-18",
      { range: 7 },
    ]);
    expect(dashboardKeys.detail("2026-12-18", 30).slice(0, 1)).toEqual(dashboardKeys.all);
  });
});

describe("dashboardQueries.detail", () => {
  it("키와 staleTime 30초를 가져요", () => {
    const options = dashboardQueries.detail("2026-12-18", 30);
    expect(options.queryKey).toEqual(["dashboard", "2026-12-18", { range: 30 }]);
    expect(options.staleTime).toBe(30_000);
  });
});

describe("무효화 prefix", () => {
  it("shared/api의 DASHBOARD_QUERY_KEY가 dashboardKeys.all과 같아요 (다른 도메인이 리터럴로 무효화해요)", async () => {
    const { DASHBOARD_QUERY_KEY } = await import("@/shared/api");
    expect(DASHBOARD_QUERY_KEY).toEqual(dashboardKeys.all);
  });
});
