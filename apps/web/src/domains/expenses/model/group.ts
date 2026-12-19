import type { Expense, IsoDate } from "@chagok/contracts";

export type ExpenseDayGroup = { date: IsoDate; total: number; items: Expense[] };

/** 날짜별로 묶고 날짜별 합계를 내요. 최신 날짜가 위, 같은 날 안의 순서는 서버 순서(최신순)를 지켜요 */
export function groupByDate(items: readonly Expense[]): ExpenseDayGroup[] {
  const groups = new Map<IsoDate, ExpenseDayGroup>();
  for (const item of items) {
    const group = groups.get(item.businessDate);
    if (group) {
      group.items.push(item);
      group.total += item.amount;
    } else {
      groups.set(item.businessDate, {
        date: item.businessDate,
        total: item.amount,
        items: [item],
      });
    }
  }
  return [...groups.values()].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export type CategoryTotal = { categoryId: string; name: string; total: number };

/** 카테고리별 합계, 금액이 큰 순 (같으면 이름순). 보관된 카테고리도 지출의 `categoryName`으로 보여줘요 */
export function totalsByCategory(items: readonly Expense[]): CategoryTotal[] {
  const totals = new Map<string, CategoryTotal>();
  for (const item of items) {
    const entry = totals.get(item.categoryId);
    if (entry) entry.total += item.amount;
    else
      totals.set(item.categoryId, {
        categoryId: item.categoryId,
        name: item.categoryName,
        total: item.amount,
      });
  }
  return [...totals.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

export function sumAmounts(items: readonly Expense[]): number {
  return items.reduce((sum, item) => sum + item.amount, 0);
}
