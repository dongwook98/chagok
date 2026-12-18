"use client";

import { useQuery } from "@tanstack/react-query";
import { Package, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { INVENTORY_UNIT_LABELS } from "@chagok/contracts";

import { BTN, EMPTY, LABEL, ROUTES, STOCK } from "@/shared/config";
import { formatQuantity } from "@/shared/lib";
import { Badge, EmptyState, ErrorState, ListItem, LoadingState } from "@/shared/ui";

import { inventoryQueries } from "../api/inventory.queries";
import { sortInventoryItems } from "../model/inventory-list";
import { TextField } from "./TextField";

type StockItemPickerProps = {
  onSelect: (itemId: string) => void;
  /** 품목이 없을 때 "품목 추가"(재고 화면으로 이동)를 누르면 시트를 닫아요 */
  onLeave?: () => void;
};

/**
 * 재고 조정 1단계: 품목 선택 (QUICK-ENTRY 2단계-C 1번). 검색 입력 + 목록(이름 · 수량 · 재고 부족 배지).
 * 목록은 시트 안 작은 영역이라 Suspense 대신 `useQuery` 상태로 로딩·오류를 그려요 (QUICK-ENTRY 5).
 */
export function StockItemPicker({ onSelect, onLeave }: StockItemPickerProps) {
  const [search, setSearch] = useState("");
  const { data, isPending, isError, refetch } = useQuery(inventoryQueries.list());

  if (isPending) return <LoadingState className="py-6" />;
  if (isError)
    return <ErrorState title={STOCK.loadError} onRetry={() => void refetch()} className="py-6" />;
  if (data.items.length === 0)
    return (
      <EmptyState
        title={EMPTY.stockPicker.title}
        description={EMPTY.stockPicker.description}
        className="py-6"
        action={
          <Link
            href={ROUTES.inventory}
            onClick={onLeave}
            className="inline-flex h-12 items-center justify-center rounded-control bg-primary px-5 text-body-strong text-primary-foreground hover:bg-primary-hover"
          >
            {BTN.addItem}
          </Link>
        }
      />
    );

  const keyword = search.trim().toLocaleLowerCase("ko-KR");
  const items = sortInventoryItems(data.items).filter((item) =>
    item.name.toLocaleLowerCase("ko-KR").includes(keyword),
  );

  return (
    <div className="flex flex-col gap-3 pb-4">
      <TextField
        label={STOCK.picker.label}
        type="search"
        placeholder={STOCK.picker.placeholder}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {items.length === 0 ? (
        <p className="py-6 text-center text-body text-text-sub">{STOCK.picker.noMatch}</p>
      ) : (
        <ul>
          {items.map((item) => (
            <ListItem
              key={item.id}
              icon={
                item.isLow ? (
                  <TriangleAlert className="size-5" aria-hidden="true" />
                ) : (
                  <Package className="size-5" aria-hidden="true" />
                )
              }
              iconTone={item.isLow ? "warning" : "neutral"}
              title={item.name}
              description={formatQuantity(item.quantity, INVENTORY_UNIT_LABELS[item.unit])}
              trailing={item.isLow ? <Badge tone="warning">{LABEL.lowStock}</Badge> : null}
              onSelect={() => onSelect(item.id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
