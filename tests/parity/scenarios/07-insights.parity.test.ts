// 인사이트 동등성: 같은 요일 4주 매출 + 오늘 마감(INS-01), 마감 5번 중 현금 부족(INS-03)을 만들어서
// 대시보드의 `insights`가 두 서버에서 똑같은지 봐요.
// 목업은 가입하면 DB를 통째로 빈 상태로 바꿔서(06-signup과 같아요) 새 매장에서 시작하고, 파일 이름순으로 06 뒤에 돌아요.
import { describe, expect, it } from "vitest";

import { DashboardSchema } from "@chagok/contracts";

import { Parity } from "../src/harness";
import { injectOrigins } from "../src/origins";
import { day, TODAY } from "./support";

// 새 매장에는 시드 id가 없어요
const parity = new Parity(injectOrigins(), new Set());
const email = `parity-insights-${Date.now()}@example.com`;
const password = "parity1234";

describe("인사이트", () => {
  it("가입 직후에는 인사이트가 없어요", async () => {
    await parity.call({
      method: "POST",
      path: "/auth/signup",
      body: { email, password, storeName: "인사이트 가게", businessType: "cafe" },
      auth: false,
      cookies: true,
    });
    const { api, mock } = await parity.call({ method: "GET", path: "/dashboard" });
    expect(DashboardSchema.parse(api.body).insights).toEqual([]);
    expect(DashboardSchema.parse(mock.body).insights).toEqual([]);
  });

  it("매출·마감을 같은 순서로 쌓은 뒤 insights가 같아요", async () => {
    // 같은 요일 4주 전 매출은 40만원, 오늘은 70만원 (+75%)
    for (const ago of [28, 21, 14, 7]) {
      await parity.call({
        method: "POST",
        path: "/sales",
        body: { businessDate: day(-ago), card: 400_000, cash: 0, transfer: 0, delivery: 0 },
      });
    }
    await parity.call({
      method: "POST",
      path: "/sales",
      body: { businessDate: TODAY, card: 700_000, cash: 0, transfer: 0, delivery: 0 },
    });

    // 마감 전: 어제도 마감하지 않았으니 매출 인사이트는 아직 없어요
    const before = await parity.call({ method: "GET", path: "/dashboard" });
    expect(DashboardSchema.parse(before.api.body).insights).toEqual([]);

    // 시작 시재 10,000원에서 센 금액이 모자라거나(−) 맞거나 남아요: 4번 모자람, 1번 남음
    const counted = [9_000, 8_000, 10_500, 9_500, 7_000] as const;
    for (const [i, cashCounted] of counted.entries()) {
      await parity.call({
        method: "POST",
        path: `/closings/${day(i - 4)}`,
        body: { startingCash: 10_000, cashCounted },
      });
    }

    const { api, mock } = await parity.call({ method: "GET", path: "/dashboard" });
    const insights = DashboardSchema.parse(api.body).insights;
    expect(insights.map((insight) => insight.kind)).toEqual(["weekdaySales", "cashDiffPattern"]);
    expect(DashboardSchema.parse(mock.body).insights).toEqual(insights);
    await parity.call({ method: "GET", path: "/dashboard?range=30" });
  });
});
