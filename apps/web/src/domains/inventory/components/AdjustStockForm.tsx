"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { STOCK } from "@/shared/config";
import { ErrorState, LoadingState } from "@/shared/ui";

import { inventoryQueries } from "../api/inventory.queries";
import { AdjustStockPanel } from "./AdjustStockPanel";
import { StockItemPicker } from "./StockItemPicker";

export type AdjustStockFormProps = {
  /** 재고 화면 행에서 열었을 때의 품목. 있으면 품목 선택 단계를 건너뛰어요 (QUICK-ENTRY 2단계-C 3번) */
  itemId?: string;
  /** 저장 성공 후 불러요. 시트 닫기는 쉘이 해요 */
  onDone: () => void;
  /** 데스크탑 Dialog의 "취소" 버튼용. 닫기 요청이라 입력값이 있으면 쉘이 확인을 물어요 */
  onCancel?: () => void;
  /** 입력값이 기본값에서 바뀌었는지(품목을 골랐거나 수량을 입력했는지). 닫기·이전 확인에 써요 */
  onDirtyChange?: (isDirty: boolean) => void;
};

/**
 * ＋입력 시트 2단계-C 슬롯: 재고 조정 폼 (품목 선택 → 방향·수량 → 저장). props 계약은 `docs/screens/QUICK-ENTRY.md`의 "슬롯 계약"이에요.
 * 레이아웃 약속은 `AddSaleForm`과 같아요 (루트 `flex min-h-0 flex-1 flex-col`, 하단 고정 영역 `shrink-0 px-5 pb-5`).
 * 날짜는 없어요 — 재고는 마감과 무관해요. 재고 화면의 수량 직접 조정 시트도 이 컴포넌트를 그대로 써요.
 * - `itemId`가 없으면 품목을 고른 것만으로 dirty예요. 고른 품목이 보관돼 목록에 없으면 다시 고르게 해요.
 */
export function AdjustStockForm({ itemId, onDone, onCancel, onDirtyChange }: AdjustStockFormProps) {
  const [selectedId, setSelectedId] = useState<string | null>(itemId ?? null);
  const { data, isError, refetch } = useQuery(inventoryQueries.list());
  const item = data?.items.find((candidate) => candidate.id === selectedId);
  const canChangeItem = itemId === undefined;

  function select(id: string | null) {
    setSelectedId(id);
    onDirtyChange?.(id !== null && canChangeItem);
  }

  // 데이터가 이미 있으면 백그라운드 재조회가 실패해도 폼(입력값)을 그대로 둬요
  if (selectedId !== null && !data && !isError)
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <LoadingState className="py-6" />
      </div>
    );
  if (selectedId !== null && !data)
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <ErrorState title={STOCK.loadError} onRetry={() => void refetch()} className="py-6" />
      </div>
    );

  if (!item)
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5">
        <StockItemPicker onSelect={select} onLeave={onCancel} />
      </div>
    );

  return (
    <AdjustStockPanel
      key={item.id}
      item={item}
      baseDirty={canChangeItem}
      onChangeItem={canChangeItem ? () => select(null) : undefined}
      onDone={onDone}
      onCancel={onCancel}
      onDirtyChange={onDirtyChange}
    />
  );
}
