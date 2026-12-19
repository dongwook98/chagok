import type {
  Activity,
  Closing,
  ClosingStatus,
  Dashboard,
  DashboardRange,
  Expense,
  InventoryItem,
  IsoDate,
  SalesByMethod,
  SalesEntry,
} from "@chagok/contracts";

import { addDays, monthStart } from "./date";

/** 대시보드 집계에 필요한 데이터의 부분 */
export type DashboardSource = {
  salesEntries: SalesEntry[];
  expenses: Expense[];
  closings: Closing[];
  inventoryItems: InventoryItem[];
  activities: Activity[];
};

/** 이 파일은 순수 함수만 둬요 (저장소·시계·난수를 읽지 않아요). 합계는 전부 정수 원이에요. */

export function sumSales(entries: SalesEntry[]): number {
  return entries.reduce((sum, entry) => sum + entry.total, 0);
}

export function sumByMethod(entries: SalesEntry[]): SalesByMethod {
  const result: SalesByMethod = { card: 0, cash: 0, transfer: 0, delivery: 0 };
  for (const entry of entries) {
    result.card += entry.card;
    result.cash += entry.cash;
    result.transfer += entry.transfer;
    result.delivery += entry.delivery;
  }
  return result;
}

/** 양 끝을 포함하는 기간 (`YYYY-MM-DD` 문자열은 사전순 = 날짜순이에요) */
export function inRange<T extends { businessDate: IsoDate }>(
  items: T[],
  from: IsoDate,
  to: IsoDate,
): T[] {
  return items.filter((item) => item.businessDate >= from && item.businessDate <= to);
}

/** `date`로 끝나는 `range`일, 날짜 오름차순. 매출 없는 날은 `total: 0`으로 채워요 */
export function buildSalesTrend(
  entries: SalesEntry[],
  date: IsoDate,
  range: DashboardRange,
): Dashboard["salesTrend"] {
  const totals = new Map<IsoDate, number>();
  for (const entry of entries) {
    totals.set(entry.businessDate, (totals.get(entry.businessDate) ?? 0) + entry.total);
  }
  return Array.from({ length: range }, (_, i) => {
    const day = addDays(date, i - (range - 1));
    return { date: day, total: totals.get(day) ?? 0 };
  });
}

/** 카테고리별 지출 합계, 금액 내림차순 (같으면 이름순). 지출이 없는 카테고리는 빼요 */
export function buildExpenseByCategory(expenses: Expense[]): Dashboard["expenseByCategory"] {
  const groups = new Map<string, { name: string; amount: number }>();
  for (const expense of expenses) {
    const group = groups.get(expense.categoryId);
    if (group) group.amount += expense.amount;
    else groups.set(expense.categoryId, { name: expense.categoryName, amount: expense.amount });
  }
  return [...groups.entries()]
    .map(([categoryId, { name, amount }]) => ({ categoryId, name, amount }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, "ko"));
}

/**
 * 재고 부족 = `quantity < minQuantity` (같으면 부족이 아니에요).
 * 수량은 소수 둘째 자리라서 100배 한 정수로 비교해요 (DOMAIN 4).
 */
export function findLowStock(items: InventoryItem[]): Dashboard["lowStock"] {
  return items
    .filter((item) => Math.round(item.quantity * 100) < Math.round(item.minQuantity * 100))
    .map(({ id, name, unit, quantity, minQuantity }) => ({
      id,
      name,
      unit,
      quantity,
      minQuantity,
    }));
}

/** 최신순 `limit`건. 시각이 같으면 나중에 쌓인 것(id가 큰 것)이 먼저예요 */
export function latestActivities(activities: Activity[], limit: number): Activity[] {
  return [...activities]
    .sort(
      (a, b) =>
        b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id, "en", { numeric: true }),
    )
    .slice(0, limit);
}

/** 마감 기록이 없는 날은 `open`이에요 */
export function closingStatusOf(closings: Closing[], date: IsoDate): ClosingStatus {
  return closings.find((closing) => closing.date === date)?.status ?? "open";
}

/** 마감한(`closed`) 날인지. 다시 연(`reopened`) 날과 기록 없는 날(`open`)은 수정할 수 있어요 */
export function isDayClosed(closings: Closing[], date: IsoDate): boolean {
  return closingStatusOf(closings, date) === "closed";
}

/** 그날 기록의 결제수단별 매출과 지출 합계 */
export function dayTotals(
  source: { salesEntries: SalesEntry[]; expenses: Expense[] },
  date: IsoDate,
): { salesByMethod: SalesByMethod; expenseTotal: number } {
  return {
    salesByMethod: sumByMethod(inRange(source.salesEntries, date, date)),
    expenseTotal: inRange(source.expenses, date, date).reduce((sum, e) => sum + e.amount, 0),
  };
}

/** API-SPEC 5 `GET /dashboard` 응답을 만들어요 */
export function buildDashboard(
  source: DashboardSource,
  { date, range }: { date: IsoDate; range: DashboardRange },
): Dashboard {
  const todaySales = source.salesEntries.filter((entry) => entry.businessDate === date);
  const yesterday = addDays(date, -1);
  const yesterdaySales = source.salesEntries.filter((entry) => entry.businessDate === yesterday);
  const from = monthStart(date);
  const monthSales = inRange(source.salesEntries, from, date);
  const monthExpenses = inRange(source.expenses, from, date);

  return {
    date,
    today: {
      sales: sumSales(todaySales),
      expenses: source.expenses
        .filter((expense) => expense.businessDate === date)
        .reduce((sum, expense) => sum + expense.amount, 0),
      salesByMethod: sumByMethod(todaySales),
    },
    compareYesterday: { salesDiff: sumSales(todaySales) - sumSales(yesterdaySales) },
    monthToDate: {
      sales: sumSales(monthSales),
      expenses: monthExpenses.reduce((sum, expense) => sum + expense.amount, 0),
    },
    closing: { status: closingStatusOf(source.closings, date) },
    salesTrend: buildSalesTrend(
      inRange(source.salesEntries, addDays(date, -(range - 1)), date),
      date,
      range,
    ),
    expenseByCategory: buildExpenseByCategory(monthExpenses),
    lowStock: findLowStock(source.inventoryItems),
    recentActivities: latestActivities(source.activities, 5),
  };
}
