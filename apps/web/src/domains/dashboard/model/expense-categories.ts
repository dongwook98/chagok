import type { Dashboard } from "@chagok/contracts";

export type CategoryExpense = Dashboard["expenseByCategory"][number];

export type CategoryRowData = CategoryExpense & {
  /** 월 지출 대비 비율(%) */
  percent: number;
  /** 막대 길이(%). 가장 큰 카테고리를 100으로 해요 */
  barPercent: number;
};

/** C2 행 데이터. 서버가 금액 내림차순으로 내려주니 순서는 그대로 두고 비율만 계산해요 */
export function toCategoryRows(
  categories: readonly CategoryExpense[],
  monthExpenses: number,
): CategoryRowData[] {
  const max = categories.reduce((m, c) => Math.max(m, c.amount), 0);
  return categories.map((category) => ({
    ...category,
    percent: monthExpenses > 0 ? Math.round((category.amount / monthExpenses) * 100) : 0,
    barPercent: max > 0 ? Math.round((category.amount / max) * 100) : 0,
  }));
}
