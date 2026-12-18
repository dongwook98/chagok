"use client";

/**
 * `/expenses` 화면. **지금은 스텁이에요** — 지출 슬라이스가 EXPENSES.md대로 채워요.
 * `page.tsx`가 `prefetchExpensesScreen`으로 목록(`expensesQueries.list(defaultExpenseListParams(date))`)과
 * 카테고리(`expenseCategoryQueries.list()`)를 서버에서 불러와 hydrate해요.
 */
export function ExpensesScreen() {
  return <h1 className="pt-4 text-title-1 text-text max-lg:text-title-3">지출</h1>;
}
