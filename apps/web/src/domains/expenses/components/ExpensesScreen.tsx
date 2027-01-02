"use client";

import { useSuspenseQuery } from "@tanstack/react-query";
import { type ReactNode, useDeferredValue, useState } from "react";

import type { Expense, ExpenseListParams, IsoDate } from "@chagok/contracts";

import { EMPTY } from "@/shared/config";
import { cn, monthStart } from "@/shared/lib";
import { AsyncBoundary, Card, EmptyState } from "@/shared/ui";

import { expensesQueries } from "../api/expenses.queries";
import { useExpenseListParams } from "../hooks/use-expense-list-params";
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

const sameParams = (a: ExpenseListParams, b: ExpenseListParams) =>
  a.from === b.from && a.to === b.to && a.categoryId === b.categoryId;

/**
 * `/expenses` 화면 (EXPENSES). `page.tsx`가 기본 조건(이번 달·전체) 목록과 카테고리를 prefetch해요.
 * 필터를 바꾸면 새 조건을 받는 동안 이전 목록을 그대로 두고 `aria-busy`로 알려요 (`useDeferredValue`).
 * 기간이 잘못된 동안(직접 선택 중)은 필터 아래에 오류를 보여주고 마지막으로 유효했던 조건의 목록을 계속 보여줘요.
 */
export function ExpensesScreen({ addAction }: ExpensesScreenProps) {
  const { today, preset, range, categoryId, result } = useExpenseListParams();
  const [editing, setEditing] = useState<Expense | null>(null);
  const [shown, setShown] = useState<ExpenseListParams | null>(result.ok ? result.params : null);
  // 렌더 중 상태 조정 (effect 없이): 유효한 새 조건이면 기억해요
  if (result.ok && (shown === null || !sameParams(shown, result.params))) setShown(result.params);
  const params = result.ok ? result.params : shown;

  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      {/* 1024 미만에서는 위의 매출|지출 전환(app-shell)이 제목 자리를 대신해서, 제목은 보조기술에만 남겨요 */}
      <div className="flex items-center justify-between gap-3 pt-4 max-lg:sr-only">
        <h1 className="text-title-1 text-text">지출</h1>
        {addAction ? <div className="max-lg:hidden">{addAction}</div> : null}
      </div>

      <div className="flex flex-col gap-3">
        <PeriodFilter
          preset={preset}
          range={range}
          today={today}
          error={result.ok ? undefined : result.message}
        />
        <CategoryFilter value={categoryId} />
      </div>

      {params ? (
        <AsyncBoundary
          errorTitle="지출을 불러오지 못했어요"
          resetKeys={[params.from, params.to, params.categoryId]}
        >
          <ExpensesContent
            from={params.from}
            to={params.to}
            categoryId={params.categoryId}
            today={today}
            addAction={addAction}
            onSelect={setEditing}
          />
        </AsyncBoundary>
      ) : null}

      <EditExpenseSheet expense={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

type ExpensesContentProps = {
  from: IsoDate;
  to: IsoDate;
  categoryId: string | undefined;
  today: IsoDate;
  addAction?: ReactNode;
  onSelect: (expense: Expense) => void;
};

function ExpensesContent({
  from,
  to,
  categoryId,
  today,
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
  // 빈 상태 문구는 화면에 보이는(미뤄진) 조건 기준이에요: 기본 조건(이번 달·전체)에서 0건이면 첫 사용
  const isInitialFilter =
    deferredCategoryId === undefined && deferredFrom === monthStart(today) && deferredTo === today;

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
