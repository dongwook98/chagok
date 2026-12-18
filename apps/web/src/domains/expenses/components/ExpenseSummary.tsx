import type { Expense } from "@chagok/contracts";

import { formatMonthDay, formatWon } from "@/shared/lib";
import { Amount, Card } from "@/shared/ui";

import { sumAmounts, totalsByCategory } from "../model/group";
import type { CustomRange } from "../model/period";

/** "12월 1일 ~ 12월 18일" (하루면 "12월 18일") */
export function formatRangeLabel(range: CustomRange): string {
  return range.from === range.to
    ? formatMonthDay(range.from)
    : `${formatMonthDay(range.from)} ~ ${formatMonthDay(range.to)}`;
}

/**
 * 합계 카드 (EXPENSES 1 핵심 숫자). 필터 결과 전체의 합계와, 데스크탑에서는 카테고리별 합계(금액순)를
 * 목록 `items`에서 렌더 중 계산해요. 지출은 빨강을 쓰지 않아요 (`Amount tone=expense` + "지출" 라벨).
 */
export function ExpenseSummary({
  items,
  range,
}: {
  items: readonly Expense[];
  range: CustomRange;
}) {
  const total = sumAmounts(items);
  const byCategory = totalsByCategory(items);
  return (
    <Card as="section" aria-labelledby="expense-summary-title" className="flex flex-col gap-1">
      <h2 id="expense-summary-title" className="text-label text-text-sub">
        {formatRangeLabel(range)} 지출
      </h2>
      <Amount value={total} tone="expense" className="text-display-sm lg:text-display" />
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        이 기간 지출은 {formatWon(total)}이에요
      </p>
      {byCategory.length > 0 ? (
        <ul aria-label="카테고리별 합계" className="mt-4 flex flex-col gap-2 max-lg:hidden">
          {byCategory.map((entry) => (
            <li key={entry.categoryId} className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate text-body text-text">{entry.name}</span>
              <Amount value={entry.total} tone="expense" className="text-body-strong" />
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}
