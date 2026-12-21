import type { Closing, Expense, Insight, IsoDate, SalesEntry } from "@chagok/contracts";

import { closingStatusOf, inRange, sumSales } from "./aggregate";
import { addDays, dayOfWeek, monthStart } from "./date";
import { formatWon } from "./format";

/** 오늘의 한 줄 인사이트 임계값. 규칙은 004 계획 B절 */
export const INSIGHT_RULES = {
  maxInsights: 2,
  weekdaySales: { weeks: 4, minRecords: 3, minPercent: 20 },
  expenseShare: { minPoints: 5, minDayOfMonth: 7 },
  cashDiffPattern: { window: 5, minCount: 3, maxAgeDays: 30 },
} as const;

type InsightSource = { salesEntries: SalesEntry[]; expenses: Expense[]; closings: Closing[] };

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

/** 부호와 무관하게 같은 규칙으로 반올림해요 (-20.5 → -21, 20.5 → 21) */
function roundPercent(x: number): number {
  return Math.sign(x) * Math.round(Math.abs(x)) || 0;
}

/** 주격 조사. 받침 있으면 "이", 없으면 "가", 한글이 아니면 "이(가)" */
export function subjectParticle(word: string): string {
  const code = word.charCodeAt(word.length - 1);
  if (Number.isNaN(code) || code < 0xac00 || code > 0xd7a3) return "이(가)";
  return (code - 0xac00) % 28 !== 0 ? "이" : "가";
}

/** INS-01 같은 요일 매출 비교 */
export function weekdaySalesInsight(source: InsightSource, date: IsoDate): Insight | null {
  const rule = INSIGHT_RULES.weekdaySales;
  const isToday = closingStatusOf(source.closings, date) === "closed";
  const target = isToday ? date : addDays(date, -1);
  if (!isToday && closingStatusOf(source.closings, target) !== "closed") return null;

  const targetSales = sumSales(inRange(source.salesEntries, target, target));
  if (targetSales <= 0) return null;

  const baseline: number[] = [];
  for (let week = 1; week <= rule.weeks; week += 1) {
    const day = addDays(target, -7 * week);
    const total = sumSales(inRange(source.salesEntries, day, day));
    if (total > 0) baseline.push(total);
  }
  if (baseline.length < rule.minRecords) return null;

  const avg = baseline.reduce((sum, n) => sum + n, 0) / baseline.length;
  const percent = roundPercent(((targetSales - avg) / avg) * 100);
  if (Math.abs(percent) < rule.minPercent) return null;

  const weekday = `${WEEKDAYS[dayOfWeek(target)]}요일`;
  const higher = percent > 0;
  const shown = Math.abs(percent);
  const message = isToday
    ? `${weekday}치고 매출이 ${shown}% ${higher ? "높아요" : "낮아요"}`
    : `어제는 ${weekday}치고 매출이 ${shown}% ${higher ? "높았어요" : "낮았어요"}`;
  return {
    kind: "weekdaySales",
    tone: higher ? "positive" : "caution",
    message,
    detail: `지난 ${weekday} ${baseline.length}번 평균 ${formatWon(Math.round(avg))}`,
  };
}

/** 지난달 1일 ~ 같은 날(말일을 넘으면 말일) */
function previousMonthRange(date: IsoDate): { from: IsoDate; to: IsoDate } {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const lastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();
  const pad = (n: number) => String(n).padStart(2, "0");
  const prefix = `${prevYear}-${pad(prevMonth)}`;
  return { from: `${prefix}-01`, to: `${prefix}-${pad(Math.min(day, lastDay))}` };
}

function amountByCategory(expenses: Expense[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of expenses) map.set(e.categoryId, (map.get(e.categoryId) ?? 0) + e.amount);
  return map;
}

/** INS-02 지출 비중 변화 */
export function expenseShareInsight(source: InsightSource, date: IsoDate): Insight | null {
  const rule = INSIGHT_RULES.expenseShare;
  if (Number(date.slice(8, 10)) < rule.minDayOfMonth) return null;

  const prev = previousMonthRange(date);
  const salesNow = sumSales(inRange(source.salesEntries, monthStart(date), date));
  const salesPrev = sumSales(inRange(source.salesEntries, prev.from, prev.to));
  if (salesNow <= 0 || salesPrev <= 0) return null;

  const expensesNow = inRange(source.expenses, monthStart(date), date);
  const nowByCategory = amountByCategory(expensesNow);
  const prevByCategory = amountByCategory(inRange(source.expenses, prev.from, prev.to));

  const candidates = [...nowByCategory.entries()].flatMap(([categoryId, amount]) => {
    const curShare = roundPercent((amount / salesNow) * 100);
    const prevShare = roundPercent(((prevByCategory.get(categoryId) ?? 0) / salesPrev) * 100);
    const diff = curShare - prevShare;
    if (Math.abs(diff) < rule.minPoints) return [];
    const latest = expensesNow
      .filter((e) => e.categoryId === categoryId)
      .reduce((a, b) =>
        b.businessDate > a.businessDate ||
        (b.businessDate === a.businessDate && b.createdAt >= a.createdAt)
          ? b
          : a,
      );
    return [{ name: latest.categoryName, amount, curShare, prevShare, diff }];
  });
  const best = candidates.sort(
    (a, b) =>
      Math.abs(b.diff) - Math.abs(a.diff) ||
      b.amount - a.amount ||
      a.name.localeCompare(b.name, "ko"),
  )[0];
  if (!best) return null;

  const increased = best.diff > 0;
  return {
    kind: "expenseShare",
    tone: increased ? "caution" : "positive",
    message: `이번 달 ${best.name}${subjectParticle(best.name)} 매출의 ${best.curShare}%예요. 지난달 같은 기간보다 ${Math.abs(best.diff)}%p ${increased ? "늘었어요" : "줄었어요"}`,
    detail: `지난달 같은 기간 ${best.prevShare}%`,
  };
}

/** INS-03 마감 차액 패턴 */
export function cashDiffPatternInsight(source: InsightSource, date: IsoDate): Insight | null {
  const rule = INSIGHT_RULES.cashDiffPattern;
  const from = addDays(date, -(rule.maxAgeDays - 1));
  const diffs = source.closings
    .filter(
      (c): c is Closing & { cashDiff: number } =>
        c.status === "closed" && c.cashDiff !== null && c.date >= from && c.date <= date,
    )
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, rule.window)
    .map((c) => c.cashDiff);
  if (diffs.length < rule.window) return null;

  const shortList = diffs.filter((d) => d < 0);
  const overList = diffs.filter((d) => d > 0);
  if (shortList.length >= rule.minCount) {
    const total = shortList.reduce((sum, d) => sum - d, 0);
    return {
      kind: "cashDiffPattern",
      tone: "caution",
      message: `최근 마감 ${rule.window}번 중 ${shortList.length}번 현금이 모자랐어요`,
      detail: `모자란 금액 합계 ${formatWon(total)}`,
    };
  }
  if (overList.length >= rule.minCount) {
    const total = overList.reduce((sum, d) => sum + d, 0);
    return {
      kind: "cashDiffPattern",
      tone: "neutral",
      message: `최근 마감 ${rule.window}번 중 ${overList.length}번 현금이 남았어요`,
      detail: `남은 금액 합계 ${formatWon(total)}`,
    };
  }
  return null;
}

/** 오늘의 한 줄. 우선순위 INS-01 → INS-03 → INS-02, 많아야 `maxInsights`개 */
export function buildInsights(source: InsightSource, date: IsoDate): Insight[] {
  return [
    weekdaySalesInsight(source, date),
    cashDiffPatternInsight(source, date),
    expenseShareInsight(source, date),
  ]
    .filter((insight): insight is Insight => insight !== null)
    .slice(0, INSIGHT_RULES.maxInsights);
}
