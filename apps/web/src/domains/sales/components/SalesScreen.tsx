"use client";

import { type ReactNode, useMemo } from "react";

import { SALES } from "@/shared/config";
import { useBusinessDate } from "@/shared/lib";
import { AsyncBoundary, LoadingState } from "@/shared/ui";

import { resolvePeriod, thisMonthRange } from "../model/period";
import { useSalesPeriodStore } from "../model/period.store";
import { SalesListSection } from "./SalesListSection";
import { SalesPeriodFilter } from "./SalesPeriodFilter";

type SalesScreenProps = {
  /**
   * "매출 입력" CTA (데스크탑 헤더 우측, 빈 상태 액션). ＋입력 시트는 app-shell이 가지고 있어서
   * 라우트가 `QuickEntryButton`을 넘겨줘요 (sales → app-shell import는 허용되지 않아요).
   */
  addAction?: ReactNode;
};

/**
 * `/sales` 화면 (SALES.md). 기간 필터 → 합계 카드 + 날짜별 목록 → 행을 누르면 수정 시트.
 * 첫 기간(이번 달)은 `page.tsx`가 `prefetchSalesScreen`으로 서버에서 불러와 hydrate해요.
 */
export function SalesScreen({ addAction }: SalesScreenProps) {
  const today = useBusinessDate();
  const preset = useSalesPeriodStore((s) => s.preset);
  const custom = useSalesPeriodStore((s) => s.custom);
  // 같은 기간이면 같은 객체라야 `useDeferredValue`가 매 렌더 다시 미루지 않아요
  const period = useMemo(() => resolvePeriod(preset, custom, today), [preset, custom, today]);

  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      {/* 1024 미만에서는 위의 매출|지출 전환(app-shell)이 제목 자리를 대신해서, 제목은 보조기술에만 남겨요 */}
      <header className="flex items-center justify-between gap-3 pt-4 max-lg:sr-only">
        <h1 className="text-title-1 text-text">{SALES.title}</h1>
        {addAction ? <div className="max-lg:hidden">{addAction}</div> : null}
      </header>
      <SalesPeriodFilter
        period={period}
        current={period.ok ? period.params : thisMonthRange(today)}
      />
      {period.ok ? (
        <AsyncBoundary loading={<LoadingState className="min-h-60" />} errorTitle={SALES.loadError}>
          <SalesListSection
            params={period.params}
            firstUse={preset === "thisMonth"}
            addAction={addAction}
          />
        </AsyncBoundary>
      ) : null}
    </div>
  );
}
