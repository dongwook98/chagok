"use client";

import { useSuspenseQuery } from "@tanstack/react-query";
import { type ReactNode, useDeferredValue, useState } from "react";

import type { Expense } from "@chagok/contracts";

import { EMPTY } from "@/shared/config";
import { cn } from "@/shared/lib";
import { AsyncBoundary, Card, EmptyState } from "@/shared/ui";

import { expensesQueries } from "../api/expenses.queries";
import { useExpenseListParams } from "../hooks/use-expense-list-params";
import type { CustomRange } from "../model/period";
import { CategoryFilter } from "./CategoryFilter";
import { EditExpenseSheet } from "./EditExpenseSheet";
import { ExpenseList } from "./ExpenseList";
import { ExpenseSummary } from "./ExpenseSummary";
import { PeriodFilter } from "./PeriodFilter";

type ExpensesScreenProps = {
  /**
   * "지출 입력" 버튼 (＋입력 시트를 지출 폼으로 여는 버튼). `expenses`는 `app-shell`을 가져올 수 없어서
   * 라우트(`page.tsx`)가 `app-shell`의 `QuickEntryButton`을 넘겨요. 데스크탑 헤더 우측과 빈 상태에 보여요.
   */
  addAction?: ReactNode;
};

/**
 * `/expenses` 화면 (EXPENSES). `page.tsx`가 기본 조건(이번 달·전체) 목록과 카테고리를 prefetch해요.
 * 필터를 바꾸면 새 조건을 받는 동안 이전 목록을 그대로 두고 `aria-busy`로 알려요 (`useDeferredValue`).
 */
export function ExpensesScreen({ addAction }: ExpensesScreenProps) {
  const { today, preset, range, categoryId, result } = useExpenseListParams();
  const [editing, setEditing] = useState<Expense | null>(null);
  const isInitialFilter = preset === "thisMonth" && categoryId === null;

  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <div className="flex items-center justify-between gap-3 pt-4">
        <h1 className="text-title-1 text-text max-lg:text-title-3">지출</h1>
        {addAction ? <div className="max-lg:hidden">{addAction}</div> : null}
      </div>

      <div className="flex flex-col gap-3">
        <PeriodFilter
          preset={preset}
          range={range}
          today={today}
          error={result.ok ? undefined : result.message}
        />
        <CategoryFilter />
      </div>

      {result.ok ? (
        <AsyncBoundary errorTitle="지출을 불러오지 못했어요">
          <ExpensesContent
            from={result.params.from}
            to={result.params.to}
            categoryId={result.params.categoryId}
            isInitialFilter={isInitialFilter}
            addAction={addAction}
            onSelect={setEditing}
          />
        </AsyncBoundary>
      ) : null}

      <EditExpenseSheet expense={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

type ExpensesContentProps = CustomRange & {
  categoryId: string | undefined;
  isInitialFilter: boolean;
  addAction?: ReactNode;
  onSelect: (expense: Expense) => void;
};

function ExpensesContent({
  from,
  to,
  categoryId,
  isInitialFilter,
  addAction,
  onSelect,
}: ExpensesContentProps) {
  // 원시값으로 미뤄야 렌더마다 새 객체가 생겨도 다시 미루지 않아요
  const deferredFrom = useDeferredValue(from);
  const deferredTo = useDeferredValue(to);
  const deferredCategoryId = useDeferredValue(categoryId);
  const isStale = deferredFrom !== from || deferredTo !== to || deferredCategoryId !== categoryId;
  const { data } = useSuspenseQuery(
    expensesQueries.list({ from: deferredFrom, to: deferredTo, categoryId: deferredCategoryId }),
  );
  const range = { from: deferredFrom, to: deferredTo };

  return (
    <div
      aria-busy={isStale || undefined}
      className={cn(
        "duration-fast grid gap-4 transition-opacity lg:grid-cols-12 lg:items-start lg:gap-6",
        isStale && "opacity-60",
      )}
    >
      <div className="lg:col-span-4">
        <ExpenseSummary items={data.items} range={range} />
      </div>
      <Card className="lg:col-span-8">
        {data.items.length > 0 ? (
          <ExpenseList items={data.items} onSelect={onSelect} />
        ) : isInitialFilter ? (
          <EmptyState
            title={EMPTY.expenses.title}
            description={EMPTY.expenses.description}
            action={addAction}
          />
        ) : (
          <EmptyState
            title={EMPTY.expensesFiltered.title}
            description={EMPTY.expensesFiltered.description}
          />
        )}
      </Card>
    </div>
  );
}
