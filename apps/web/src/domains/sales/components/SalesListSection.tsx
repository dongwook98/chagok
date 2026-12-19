"use client";

import { useSuspenseQuery } from "@tanstack/react-query";
import { type ReactNode, useDeferredValue, useState } from "react";

import type { SalesEntry, SalesListParams } from "@chagok/contracts";

import { cn, formatKoreanDate } from "@/shared/lib";
import { Amount, Card } from "@/shared/ui";

import { salesQueries } from "../api/sales.queries";
import { groupSalesByDate } from "../model/sales-list";
import { EditSaleSheet } from "./EditSaleSheet";
import { SaleRow } from "./SaleRow";
import { SalesEmpty } from "./SalesEmpty";
import { SalesSummaryCard } from "./SalesSummaryCard";

type SalesListSectionProps = {
  params: SalesListParams;
  /** 이번 달을 보고 있는지 (빈 상태가 첫 사용일 수 있는지, `SalesEmpty`) */
  firstUse: boolean;
  addAction?: ReactNode;
};

/**
 * 합계 카드 + 날짜별 목록. 기간을 바꾸면 이전 목록을 유지한 채 새로 불러와요
 * (`useDeferredValue` + `aria-busy`, SALES 4). 행을 누르면 수정 시트가 열려요.
 */
export function SalesListSection({ params, firstUse, addAction }: SalesListSectionProps) {
  const deferred = useDeferredValue(params);
  const { data } = useSuspenseQuery(salesQueries.list(deferred));
  const [selected, setSelected] = useState<SalesEntry | null>(null);
  const isStale = deferred.from !== params.from || deferred.to !== params.to;
  // 고른 행은 최신 목록에서 다시 찾아요. 지워졌으면(다른 기기 포함) 시트가 닫혀요
  const current = selected ? (data.items.find((sale) => sale.id === selected.id) ?? null) : null;

  if (data.items.length === 0) {
    return (
      <Card aria-busy={isStale || undefined}>
        <SalesEmpty firstUse={firstUse} addAction={addAction} />
      </Card>
    );
  }

  const groups = groupSalesByDate(data.items);
  return (
    <div
      aria-busy={isStale || undefined}
      className={cn(
        "duration-fast grid grid-cols-1 gap-3 transition-opacity md:gap-4 lg:grid-cols-12 lg:items-start lg:gap-6",
        isStale && "opacity-60",
      )}
    >
      <div className="lg:col-span-4">
        <SalesSummaryCard params={deferred} items={data.items} />
      </div>
      <Card className="flex flex-col gap-4 lg:col-span-8">
        {groups.map((group) => (
          <section key={group.date} aria-labelledby={`sales-day-${group.date}`}>
            <div className="flex items-center justify-between gap-3 pb-1">
              <h2 id={`sales-day-${group.date}`} className="text-label text-text-sub">
                {formatKoreanDate(group.date)}
              </h2>
              <Amount value={group.total} className="text-label" />
            </div>
            <ul>
              {group.items.map((sale) => (
                <SaleRow key={sale.id} sale={sale} onSelect={() => setSelected(sale)} />
              ))}
            </ul>
          </section>
        ))}
      </Card>
      <EditSaleSheet sale={current} onClose={() => setSelected(null)} />
    </div>
  );
}
