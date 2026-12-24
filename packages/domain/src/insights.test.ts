import { describe, expect, it } from "vitest";

import { type Closing, type Expense, InsightSchema, type SalesEntry } from "@chagok/contracts";

import { addDays } from "./date";
import {
  buildInsights,
  cashDiffPatternInsight,
  expenseShareInsight,
  INSIGHT_RULES,
  ratioPercent,
  subjectParticle,
  weekdaySalesInsight,
} from "./insights";
import { buildClosing, buildExpense, buildSale } from "./testing";

type Source = { salesEntries: SalesEntry[]; expenses: Expense[]; closings: Closing[] };

const TODAY = "2026-12-22"; // 화요일
const sale = (businessDate: string, total: number) => buildSale({ businessDate, card: total });
const closed = (date: string, cashDiff: number | null = 0) => buildClosing({ date, cashDiff });
const src = (partial: Partial<Source> = {}): Source => ({
  salesEntries: [],
  expenses: [],
  closings: [],
  ...partial,
});

/** 오늘 기준 1~4주 전 같은 요일 매출 */
function baselineSales(totals: number[]): SalesEntry[] {
  return totals.map((total, i) => sale(addDays(TODAY, -7 * (i + 1)), total));
}

describe("subjectParticle", () => {
  it("받침 있으면 이, 없으면 가, 한글이 아니면 이(가)예요", () => {
    expect(subjectParticle("재료비")).toBe("가");
    expect(subjectParticle("공과금")).toBe("이");
    expect(subjectParticle("Coffee")).toBe("이(가)");
    expect(subjectParticle("")).toBe("이(가)");
  });
});

describe("weekdaySalesInsight (INS-01)", () => {
  const base = baselineSales([1000, 1000, 1000, 1000]);

  it("오늘 마감했고 30% 높으면 positive예요", () => {
    const insight = weekdaySalesInsight(
      src({ salesEntries: [...base, sale(TODAY, 1300)], closings: [closed(TODAY)] }),
      TODAY,
    );
    expect(insight).toEqual({
      kind: "weekdaySales",
      tone: "positive",
      message: "화요일치고 매출이 30% 높아요",
      detail: "지난 화요일 4번 평균 1,000원",
    });
  });

  it("오늘 마감했고 30% 낮으면 caution이에요", () => {
    const insight = weekdaySalesInsight(
      src({ salesEntries: [...base, sale(TODAY, 700)], closings: [closed(TODAY)] }),
      TODAY,
    );
    expect(insight?.message).toBe("화요일치고 매출이 30% 낮아요");
    expect(insight?.tone).toBe("caution");
  });

  it("오늘 안 닫았고 어제 마감했으면 어제 기준 문구예요", () => {
    const yesterday = addDays(TODAY, -1); // 월요일
    const salesEntries = [
      ...[1, 2, 3, 4].map((w) => sale(addDays(yesterday, -7 * w), 1000)),
      sale(yesterday, 1300),
      sale(TODAY, 50),
    ];
    const high = weekdaySalesInsight(src({ salesEntries, closings: [closed(yesterday)] }), TODAY);
    expect(high?.message).toBe("어제는 월요일치고 매출이 30% 높았어요");
    expect(high?.detail).toBe("지난 월요일 4번 평균 1,000원");

    const low = weekdaySalesInsight(
      src({
        salesEntries: [...salesEntries.slice(0, 4), sale(yesterday, 700)],
        closings: [closed(yesterday)],
      }),
      TODAY,
    );
    expect(low?.message).toBe("어제는 월요일치고 매출이 30% 낮았어요");
  });

  it("오늘도 어제도 마감 전이면 null이에요", () => {
    expect(
      weekdaySalesInsight(src({ salesEntries: [...base, sale(TODAY, 1300)] }), TODAY),
    ).toBeNull();
  });

  it("다시 연 마감은 마감한 날로 보지 않아요", () => {
    const reopened = buildClosing({ date: TODAY, status: "reopened", cashDiff: null });
    expect(
      weekdaySalesInsight(
        src({ salesEntries: [...base, sale(TODAY, 1300)], closings: [reopened] }),
        TODAY,
      ),
    ).toBeNull();
  });

  it("경계: 표시 20%는 보이고 19%는 숨겨요", () => {
    const run = (total: number) =>
      weekdaySalesInsight(
        src({ salesEntries: [...base, sale(TODAY, total)], closings: [closed(TODAY)] }),
        TODAY,
      );
    expect(run(1200)?.message).toBe("화요일치고 매출이 20% 높아요");
    expect(run(1195)?.message).toBe("화요일치고 매출이 20% 높아요"); // 19.5 → 20
    expect(run(1190)).toBeNull();
    expect(run(800)?.message).toBe("화요일치고 매출이 20% 낮아요");
    expect(run(810)).toBeNull();
  });

  it("반올림은 부호와 무관해요 (±20.5 → 21)", () => {
    const run = (total: number) =>
      weekdaySalesInsight(
        src({
          salesEntries: [...baselineSales([2000, 2000, 2000, 2000]), sale(TODAY, total)],
          closings: [closed(TODAY)],
        }),
        TODAY,
      );
    expect(run(2410)?.message).toBe("화요일치고 매출이 21% 높아요");
    expect(run(1590)?.message).toBe("화요일치고 매출이 21% 낮아요");
  });

  it("기준 기록이 2개면 null, 3개면 평균 개수를 3번으로 써요", () => {
    const run = (totals: number[]) =>
      weekdaySalesInsight(
        src({
          salesEntries: [...baselineSales(totals), sale(TODAY, 1300)],
          closings: [closed(TODAY)],
        }),
        TODAY,
      );
    expect(run([1000, 1000, 0, 0])).toBeNull();
    expect(run([1000, 1000, 1000, 0])?.detail).toBe("지난 화요일 3번 평균 1,000원");
  });

  it("매출 0원인 기준 날은 평균에서 빼요", () => {
    const insight = weekdaySalesInsight(
      src({
        salesEntries: [...baselineSales([1000, 0, 1000, 1000]), sale(TODAY, 1300)],
        closings: [closed(TODAY)],
      }),
      TODAY,
    );
    expect(insight?.detail).toBe("지난 화요일 3번 평균 1,000원");
  });

  it("비교할 날 매출이 0원이면 null이에요", () => {
    expect(
      weekdaySalesInsight(src({ salesEntries: base, closings: [closed(TODAY)] }), TODAY),
    ).toBeNull();
  });
});

describe("expenseShareInsight (INS-02)", () => {
  const DATE = "2026-12-22";
  const salesBoth = [sale("2026-12-01", 100000), sale("2026-11-01", 100000)];
  const exp = (businessDate: string, amount: number, extra: Partial<Expense> = {}) =>
    buildExpense({ businessDate, amount, ...extra });

  it("비중이 늘면 caution이에요", () => {
    const insight = expenseShareInsight(
      src({
        salesEntries: salesBoth,
        expenses: [exp("2026-12-05", 38000), exp("2026-11-05", 32000)],
      }),
      DATE,
    );
    expect(insight).toEqual({
      kind: "expenseShare",
      tone: "caution",
      message: "이번 달 재료비가 매출의 38%예요. 지난달 같은 기간보다 6%p 늘었어요",
      detail: "지난달 같은 기간 32%",
    });
  });

  it("비중이 줄면 positive이고 받침 있는 이름은 이를 써요", () => {
    const insight = expenseShareInsight(
      src({
        salesEntries: salesBoth,
        expenses: [
          exp("2026-12-05", 20000, { categoryId: "c_2", categoryName: "공과금" }),
          exp("2026-11-05", 30000, { categoryId: "c_2", categoryName: "공과금" }),
        ],
      }),
      DATE,
    );
    expect(insight?.message).toBe(
      "이번 달 공과금이 매출의 20%예요. 지난달 같은 기간보다 10%p 줄었어요",
    );
    expect(insight?.tone).toBe("positive");
  });

  it("경계: 5%p는 보이고 4%p는 숨겨요", () => {
    const run = (now: number) =>
      expenseShareInsight(
        src({
          salesEntries: salesBoth,
          expenses: [exp("2026-12-05", now), exp("2026-11-05", 32000)],
        }),
        DATE,
      );
    expect(run(37000)?.message).toContain("5%p 늘었어요");
    expect(run(36000)).toBeNull();
  });

  it("이번 달에 지출이 없는 카테고리는 후보가 아니에요", () => {
    expect(
      expenseShareInsight(
        src({ salesEntries: salesBoth, expenses: [exp("2026-11-05", 50000)] }),
        DATE,
      ),
    ).toBeNull();
  });

  it("변화가 가장 큰 카테고리를 골라요 (동률이면 금액, 이름 순)", () => {
    const a = { categoryId: "c_a", categoryName: "포장비" };
    const b = { categoryId: "c_b", categoryName: "재료비" };
    const big = expenseShareInsight(
      src({
        salesEntries: salesBoth,
        expenses: [exp("2026-12-05", 10000, a), exp("2026-12-06", 20000, b)],
      }),
      DATE,
    );
    expect(big?.message).toContain("재료비");
    const tieAmount = expenseShareInsight(
      src({
        salesEntries: salesBoth,
        expenses: [exp("2026-12-05", 10000, a), exp("2026-12-06", 10000, b)],
      }),
      DATE,
    );
    expect(tieAmount?.message).toContain("재료비"); // 금액 같으면 이름 가나다순
  });

  it("카테고리 이름은 이번 달 가장 최근 지출 것을 써요", () => {
    const insight = expenseShareInsight(
      src({
        salesEntries: salesBoth,
        expenses: [
          exp("2026-12-05", 20000, { categoryName: "옛이름" }),
          exp("2026-12-10", 20000, { categoryName: "새이름" }),
        ],
      }),
      DATE,
    );
    expect(insight?.message).toContain("새이름");
  });

  it("월초: 계산 끝 날이 7일 이상이어야 해요 (마감 전이면 어제까지)", () => {
    const run = (date: string, closings: Source["closings"] = []) =>
      expenseShareInsight(
        src({
          salesEntries: [sale(`${date.slice(0, 7)}-01`, 100000), sale("2026-11-01", 100000)],
          expenses: [exp(`${date.slice(0, 7)}-02`, 40000), exp("2026-11-01", 10000)],
          closings,
        }),
        date,
      );
    expect(run("2026-12-07")).toBeNull(); // 마감 전 → 6일까지
    expect(run("2026-12-07", [closed("2026-12-07")])).not.toBeNull();
    expect(run("2026-12-08")).not.toBeNull(); // 마감 전 → 7일까지
    expect(run("2026-12-06", [closed("2026-12-06")])).toBeNull();
  });

  it("마감 전인 오늘의 지출·매출은 세지 않아요", () => {
    const insight = expenseShareInsight(
      src({
        salesEntries: [sale("2026-12-01", 100000), sale("2026-11-01", 100000)],
        expenses: [exp("2026-12-01", 10000), exp("2026-11-01", 10000), exp(DATE, 90000)],
      }),
      DATE,
    );
    expect(insight).toBeNull();
  });

  it("부동소수 오차 없이 반올림해요 (14,500 / 100,000 = 14.5% → 15%)", () => {
    const insight = expenseShareInsight(
      src({
        salesEntries: [sale("2026-12-01", 100000), sale("2026-11-01", 100000)],
        expenses: [exp("2026-12-01", 14500), exp("2026-11-01", 10000)],
      }),
      DATE,
    );
    expect(insight?.message).toContain("매출의 15%예요");
    expect(insight?.message).toContain("5%p 늘었어요");
  });

  it("비중이 0%로 보이는 카테고리는 문장을 만들지 않아요", () => {
    const insight = expenseShareInsight(
      src({
        salesEntries: [sale("2026-12-01", 100000), sale("2026-11-01", 100000)],
        expenses: [exp("2026-12-01", 300), exp("2026-11-01", 10000)],
      }),
      DATE,
    );
    expect(insight).toBeNull();
  });

  it("매출이 0원인 기간이 있으면 null이에요", () => {
    const expenses = [exp("2026-12-05", 38000), exp("2026-11-05", 32000)];
    expect(
      expenseShareInsight(src({ salesEntries: [sale("2026-12-01", 100000)], expenses }), DATE),
    ).toBeNull();
    expect(
      expenseShareInsight(src({ salesEntries: [sale("2026-11-01", 100000)], expenses }), DATE),
    ).toBeNull();
  });

  it("지난달 같은 기간까지만 비교해요 (지난달 말일 이후 데이터는 제외)", () => {
    const insight = expenseShareInsight(
      src({
        salesEntries: [...salesBoth, sale("2026-11-25", 900000)],
        expenses: [exp("2026-12-05", 38000), exp("2026-11-05", 32000)],
      }),
      DATE,
    );
    expect(insight?.detail).toBe("지난달 같은 기간 32%");
  });

  it("1월이면 전년도 12월과 비교해요", () => {
    const insight = expenseShareInsight(
      src({
        salesEntries: [
          sale("2027-01-02", 100000),
          sale("2026-12-02", 100000),
          sale("2026-12-25", 900000),
        ],
        expenses: [exp("2027-01-03", 40000), exp("2026-12-03", 30000)],
      }),
      "2027-01-20",
    );
    expect(insight?.message).toBe(
      "이번 달 재료비가 매출의 40%예요. 지난달 같은 기간보다 10%p 늘었어요",
    );
    expect(insight?.detail).toBe("지난달 같은 기간 30%");
  });

  it("3월 31일은 2월 말일까지(평년 28일, 윤년 29일) 비교해요", () => {
    for (const [date, lastDay, nextDay] of [
      ["2027-03-31", "2027-02-28", "2027-03-01"],
      ["2028-03-31", "2028-02-29", "2028-03-01"],
    ] as const) {
      const insight = expenseShareInsight(
        src({
          salesEntries: [sale(`${date.slice(0, 7)}-02`, 100000), sale(lastDay, 100000)],
          expenses: [exp(`${date.slice(0, 7)}-03`, 40000), exp(lastDay, 30000), exp(nextDay, 1)],
        }),
        date,
      );
      expect(insight?.detail).toBe("지난달 같은 기간 30%");
    }
  });
});

describe("cashDiffPatternInsight (INS-03)", () => {
  /** 오늘부터 하루씩 거슬러 마감 기록을 만들어요 */
  const closings = (diffs: number[], startOffset = 0): Closing[] =>
    diffs.map((diff, i) => closed(addDays(TODAY, -(startOffset + i)), diff));

  it("5번 중 3번 모자라면 caution이에요", () => {
    expect(
      cashDiffPatternInsight(src({ closings: closings([-1000, 0, -2000, 500, -3000]) }), TODAY),
    ).toEqual({
      kind: "cashDiffPattern",
      tone: "caution",
      message: "최근 마감 5번 중 3번 현금이 모자랐어요",
      detail: "모자란 금액 합계 6,000원",
    });
  });

  it("5번 중 3번 남으면 neutral이에요", () => {
    expect(
      cashDiffPatternInsight(src({ closings: closings([1000, 2000, 0, -500, 3000]) }), TODAY),
    ).toEqual({
      kind: "cashDiffPattern",
      tone: "neutral",
      message: "최근 마감 5번 중 3번 현금이 남았어요",
      detail: "남은 금액 합계 6,000원",
    });
  });

  it("2번뿐이면 null이에요", () => {
    expect(
      cashDiffPatternInsight(src({ closings: closings([-1, -1, 0, 1, 1]) }), TODAY),
    ).toBeNull();
  });

  it("마감이 4번이면 null이에요", () => {
    expect(cashDiffPatternInsight(src({ closings: closings([-1, -1, -1, -1]) }), TODAY)).toBeNull();
  });

  it("최근 5번만 봐요 (오래된 마감은 제외)", () => {
    expect(
      cashDiffPatternInsight(src({ closings: closings([0, 0, 0, 0, 0, -1, -1, -1]) }), TODAY),
    ).toBeNull();
  });

  it("30일보다 오래된 마감은 무시해요", () => {
    const inside = closings([-1, -1, -1, -1]);
    const edge = closed(addDays(TODAY, -29), -1); // 30일 창 안의 마지막 날
    const old = closed(addDays(TODAY, -30), -1);
    expect(cashDiffPatternInsight(src({ closings: [...inside, edge] }), TODAY)).not.toBeNull();
    expect(cashDiffPatternInsight(src({ closings: [...inside, old] }), TODAY)).toBeNull();
  });

  it("다시 연 마감과 차액이 없는 마감은 세지 않아요", () => {
    const reopened = buildClosing({ date: addDays(TODAY, -4), status: "reopened", cashDiff: -1 });
    expect(
      cashDiffPatternInsight(src({ closings: [...closings([-1, -1, -1, -1]), reopened] }), TODAY),
    ).toBeNull();
    const noDiff = closed(addDays(TODAY, -4), null);
    expect(
      cashDiffPatternInsight(src({ closings: [...closings([-1, -1, -1, -1]), noDiff] }), TODAY),
    ).toBeNull();
  });
});

describe("buildInsights", () => {
  const weekday: Partial<Source> = {
    salesEntries: [...baselineSales([1000, 1000, 1000, 1000]), sale(TODAY, 1300)],
  };
  const cash = closings3();
  function closings3(): Closing[] {
    return [-1000, -1000, -1000, 0, 0].map((d, i) => closed(addDays(TODAY, -i), d));
  }
  const expenseData: Partial<Source> = {
    salesEntries: [sale("2026-12-01", 100000), sale("2026-11-01", 100000)],
    expenses: [
      buildExpense({ businessDate: "2026-12-05", amount: 38000 }),
      buildExpense({ businessDate: "2026-11-05", amount: 32000 }),
    ],
  };

  it("조건에 맞는 게 없으면 빈 배열이에요", () => {
    expect(buildInsights(src(), TODAY)).toEqual([]);
  });

  it("우선순위는 INS-01 → INS-03 → INS-02이고 많아야 2개예요", () => {
    const all = buildInsights(
      src({
        salesEntries: [...(weekday.salesEntries ?? []), ...(expenseData.salesEntries ?? [])],
        expenses: expenseData.expenses,
        closings: cash,
      }),
      TODAY,
    );
    expect(all.map((i) => i.kind)).toEqual(["weekdaySales", "cashDiffPattern"]);
    expect(INSIGHT_RULES.maxInsights).toBe(2);
  });

  it("INS-03과 INS-02만 만족하면 그 순서로 나와요", () => {
    const result = buildInsights(src({ ...expenseData, closings: cash }), TODAY);
    expect(result.map((i) => i.kind)).toEqual(["cashDiffPattern", "expenseShare"]);
  });

  it("모든 결과가 InsightSchema를 통과해요", () => {
    const result = buildInsights(src({ ...expenseData, closings: cash }), TODAY);
    for (const insight of result) expect(InsightSchema.safeParse(insight).success).toBe(true);
    const one = weekdaySalesInsight(src({ ...weekday, closings: [closed(TODAY)] }), TODAY);
    expect(InsightSchema.safeParse(one).success).toBe(true);
  });
});

describe("ratioPercent", () => {
  it("나머지로 반올림해서 부동소수 오차가 없어요", () => {
    expect(ratioPercent(14500, 100000)).toBe(15);
    expect(ratioPercent(-14500, 100000)).toBe(-15);
    expect(ratioPercent(1, 3)).toBe(33);
    expect(ratioPercent(2, 3)).toBe(67);
    expect(ratioPercent(-1, 1000)).toBe(0);
    expect(Object.is(ratioPercent(-1, 1000), -0)).toBe(false);
  });
});
