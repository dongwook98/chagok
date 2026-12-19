import { describe, expect, it } from "vitest";

import { buildSale } from "@/shared/mocks";

import {
  describeMethods,
  formatSaleTime,
  groupSalesByDate,
  listMethods,
  sumSales,
} from "./sales-list";

describe("매출 목록 계산", () => {
  const a = buildSale({
    businessDate: "2026-12-17",
    card: 10000,
    createdAt: "2026-12-17T03:00:00.000Z",
  });
  const b = buildSale({
    businessDate: "2026-12-18",
    cash: 20000,
    createdAt: "2026-12-18T01:00:00.000Z",
  });
  const c = buildSale({
    businessDate: "2026-12-18",
    card: 5000,
    delivery: 1000,
    createdAt: "2026-12-18T05:00:00.000Z",
  });

  it("최신 날짜가 위, 같은 날은 입력 시각 역순으로 묶고 날짜별 합계를 내요", () => {
    const groups = groupSalesByDate([a, b, c]);
    expect(groups.map((g) => g.date)).toEqual(["2026-12-18", "2026-12-17"]);
    expect(groups[0]?.items.map((s) => s.id)).toEqual([c.id, b.id]);
    expect(groups[0]?.total).toBe(26000);
  });

  it("기간 합계와 결제수단별 합계를 내요", () => {
    expect(sumSales([a, b, c])).toEqual({
      total: 36000,
      byMethod: { card: 15000, cash: 20000, transfer: 0, delivery: 1000 },
    });
  });

  it("0원이 아닌 결제수단만 보여줘요", () => {
    expect(describeMethods(c)).toBe("카드 5,000원 · 배달앱 1,000원");
    expect(describeMethods(c, " ")).toBe("카드 5,000원 배달앱 1,000원");
    expect(listMethods(c)).toEqual(["카드 5,000원", "배달앱 1,000원"]);
  });

  it("입력 시각은 KST 12시간제예요", () => {
    expect(formatSaleTime("2026-12-18T03:03:00.000Z")).toBe("오후 12:03");
    expect(formatSaleTime("2026-12-17T15:30:00.000Z")).toBe("오전 12:30");
  });
});
