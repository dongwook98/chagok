import { describe, expect, it } from "vitest";

import { toCategoryRows } from "./expense-categories";

describe("toCategoryRows", () => {
  it("월 지출 대비 비율과 최대 금액 대비 막대 길이를 계산해요", () => {
    const rows = toCategoryRows(
      [
        { categoryId: "a", name: "재료비", amount: 1_800_000 },
        { categoryId: "b", name: "임대료", amount: 900_000 },
      ],
      3_000_000,
    );
    expect(rows.map((r) => [r.percent, r.barPercent])).toEqual([
      [60, 100],
      [30, 50],
    ]);
  });
  it("지출이 없으면 0이에요", () => {
    expect(toCategoryRows([{ categoryId: "a", name: "재료비", amount: 0 }], 0)[0]).toMatchObject({
      percent: 0,
      barPercent: 0,
    });
  });
});
