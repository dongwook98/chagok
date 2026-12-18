import { useState } from "react";

import { useQuickEntryStore } from "@/domains/app-shell";
import { BTN, EMPTY } from "@/shared/config";
import { cn, formatMonthDay, monthStart } from "@/shared/lib";
import { Amount, Button, Card, EmptyState } from "@/shared/ui";

import { useDashboard } from "../hooks/use-dashboard";
import { toCategoryRows } from "../model/expense-categories";

/** 모바일에서 이 개수를 넘으면 "더 보기"로 접어요 (DASHBOARD 7). 768 이상에서는 전부 보여요 */
const MOBILE_VISIBLE_ROWS = 8;

/** C2 이번 달 지출: 카테고리별 가로 막대 (단색 `expense`, 금액순) */
export function ExpenseCategoriesCard({ className }: { className?: string }) {
  const [expanded, setExpanded] = useState(false);
  const openQuickEntry = useQuickEntryStore((s) => s.open);
  const { data, date } = useDashboard((d) => ({
    categories: d.expenseByCategory,
    monthExpenses: d.monthToDate.expenses,
  }));
  const rows = toCategoryRows(data.categories, data.monthExpenses);
  const hiddenOnMobile = rows.length - MOBILE_VISIBLE_ROWS;

  return (
    <Card as="section" className={className}>
      <h2 className="text-title-3 text-text">이번 달 지출</h2>
      <p className="mt-0.5 text-label text-text-sub">
        {formatMonthDay(monthStart(date))} ~ {formatMonthDay(date)}
      </p>
      {rows.length === 0 ? (
        <EmptyState
          title={EMPTY.dashboardCategories.title}
          description={EMPTY.dashboardCategories.description}
          className="py-6"
          action={
            <Button variant="secondary" onClick={() => openQuickEntry("expense")}>
              {BTN.addExpense}
            </Button>
          }
        />
      ) : (
        <>
          <ul className="mt-4 flex flex-col gap-4">
            {rows.map((row, index) => (
              <li
                key={row.categoryId}
                className={cn(!expanded && index >= MOBILE_VISIBLE_ROWS && "hidden md:block")}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-label text-text">{row.name}</span>
                  <span className="flex items-baseline gap-2">
                    <Amount value={row.amount} tone="expense" className="text-label" />
                    <span className="num w-9 text-right text-caption text-text-sub">
                      {row.percent}%
                    </span>
                  </span>
                </div>
                <div aria-hidden="true" className="mt-1.5 h-2 rounded-full bg-surface-sunken">
                  <div
                    className="h-full rounded-full bg-expense"
                    style={{ width: `${row.barPercent}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
          {hiddenOnMobile > 0 && !expanded ? (
            <Button
              variant="ghost"
              className="mt-3 w-full md:hidden"
              onClick={() => setExpanded(true)}
            >
              {BTN.showMore}
            </Button>
          ) : null}
        </>
      )}
    </Card>
  );
}
