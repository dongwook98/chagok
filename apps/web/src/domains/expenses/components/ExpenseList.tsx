import { ChevronRight, Receipt } from "lucide-react";

import type { Expense } from "@chagok/contracts";

import { formatKoreanDate, formatMonthDay, formatWon } from "@/shared/lib";
import { Amount, ListItem } from "@/shared/ui";

import { groupByDate } from "../model/group";

/** 행 이름: "12월 18일 재료비 85,000원, 원두. 수정" (EXPENSES 7) */
export function expenseRowLabel(expense: Expense): string {
  const memo = expense.memo ? `, ${expense.memo}` : "";
  return `${formatMonthDay(expense.businessDate)} ${expense.categoryName} ${formatWon(expense.amount)}${memo}. 수정`;
}

type ExpenseListProps = {
  items: readonly Expense[];
  onSelect: (expense: Expense) => void;
};

/** 날짜 그룹(최신 날짜가 위) + 날짜별 합계 + 지출 행. 행을 누르면 수정 시트가 열려요 */
export function ExpenseList({ items, onSelect }: ExpenseListProps) {
  const groups = groupByDate(items);
  return (
    <div className="flex flex-col gap-5">
      {groups.map((group) => (
        <section key={group.date} aria-labelledby={`expense-day-${group.date}`}>
          <div className="flex items-center justify-between gap-3 pb-1">
            <h2 id={`expense-day-${group.date}`} className="text-label text-text-sub">
              {formatKoreanDate(group.date)}
            </h2>
            <Amount value={group.total} tone="sub" className="text-label" />
          </div>
          <ul>
            {group.items.map((expense) => (
              <ListItem
                key={expense.id}
                icon={<Receipt className="size-5" aria-hidden="true" />}
                iconTone="expense"
                title={expense.categoryName}
                description={expense.memo ?? undefined}
                aria-label={expenseRowLabel(expense)}
                trailing={
                  <span className="flex items-center gap-1">
                    <Amount value={expense.amount} tone="expense" className="text-body-strong" />
                    <ChevronRight className="size-5 text-text-sub" aria-hidden="true" />
                  </span>
                }
                onSelect={() => onSelect(expense)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
