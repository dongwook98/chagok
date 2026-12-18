"use client";

import { useSuspenseQuery } from "@tanstack/react-query";
import { Check, Plus, TriangleAlert } from "lucide-react";
import { useId, useState } from "react";

import { INVENTORY_UNIT_LABELS, type InventoryItem } from "@chagok/contracts";

import { BTN, EMPTY, LABEL, STOCK } from "@/shared/config";
import { cn, formatQuantity } from "@/shared/lib";
import { Button, Card, EmptyState, SegmentedControl, type SegmentedOption } from "@/shared/ui";

import { inventoryQueries } from "../api/inventory.queries";
import { useAnnouncer } from "../hooks/use-announcer";
import {
  filterInventoryItems,
  type InventoryFilter,
  summarizeInventory,
} from "../model/inventory-list";
import { InventoryRow } from "./InventoryRow";

const FILTERS: readonly SegmentedOption<InventoryFilter>[] = [
  { value: "all", label: STOCK.filter.all },
  { value: "lowStock", label: STOCK.filter.lowStock },
];

type InventoryListProps = {
  filter: InventoryFilter;
  onFilterChange: (filter: InventoryFilter) => void;
  onAddItem: () => void;
  onEditItem: (itemId: string) => void;
  onAdjustItem: (itemId: string) => void;
};

/**
 * 재고 화면 본문: 요약 카드 → 필터 → 품목 목록. 서버가 미리 불러온 전체 목록 하나만 읽어요 (`inventoryQueries.list()`).
 * 요약 숫자와 부족 필터는 이 목록의 `isLow`로 렌더 중 계산해요 — 필터를 바꿔도 다시 불러오지 않고,
 * [+]/[−]의 낙관적 값이 요약·배지·필터에 바로 같이 반영돼요.
 */
export function InventoryList({
  filter,
  onFilterChange,
  onAddItem,
  onEditItem,
  onAdjustItem,
}: InventoryListProps) {
  const { data } = useSuspenseQuery(inventoryQueries.list());
  // 부족 필터에서 방금 조정한 품목은 부족이 풀려도 남겨요. 필터를 바꾸면 비워요
  const [stepped, setStepped] = useState<{ filter: InventoryFilter; ids: ReadonlySet<string> }>({
    filter,
    ids: new Set(),
  });
  // 필터가 바뀌면 렌더 중에 비워요 (React의 "props 변화에 state 맞추기" 패턴, effect 없이)
  if (stepped.filter !== filter) setStepped({ filter, ids: new Set() });
  const keep = stepped.filter === filter ? stepped.ids : new Set<string>();
  const summaryId = useId();
  const { regionRef, announce } = useAnnouncer();
  const summary = summarizeInventory(data.items);
  const items = filterInventoryItems(data.items, filter, keep);

  function handleStep(item: InventoryItem, quantity: number) {
    announce(STOCK.announce(item.name, formatQuantity(quantity, INVENTORY_UNIT_LABELS[item.unit])));
    if (filter === "lowStock") setStepped({ filter, ids: new Set(keep).add(item.id) });
  }

  if (summary.total === 0)
    return (
      <Card>
        <EmptyState
          title={EMPTY.inventory.title}
          description={EMPTY.inventory.description}
          action={
            <Button onClick={onAddItem}>
              <Plus className="size-5" aria-hidden="true" />
              {BTN.addItem}
            </Button>
          }
        />
      </Card>
    );

  return (
    <>
      <Card as="section" aria-labelledby={summaryId} className="flex items-center gap-4 lg:w-1/3">
        <div className="min-w-0 flex-1">
          <h2 id={summaryId} className="text-label text-text-sub">
            {LABEL.lowStock}
          </h2>
          <p
            className={cn(
              "num flex items-center gap-2 text-display-sm lg:text-display",
              summary.low > 0 ? "text-warning" : "text-primary",
            )}
          >
            {summary.low > 0 ? (
              <TriangleAlert className="size-7 shrink-0" aria-hidden="true" />
            ) : null}
            {STOCK.count(summary.low)}
          </p>
          <p className="num text-label text-text-sub">{STOCK.summaryTotal(summary.total)}</p>
        </div>
      </Card>
      <SegmentedControl
        aria-label={STOCK.filter.label}
        options={FILTERS}
        value={filter}
        onChange={onFilterChange}
        className="self-start"
      />
      {items.length === 0 ? (
        <Card>
          <EmptyState
            title={EMPTY.inventoryLowStock.title}
            description={EMPTY.inventoryLowStock.description}
            icon={
              <span className="mb-2 flex size-12 items-center justify-center rounded-full bg-primary-tint text-primary">
                <Check className="size-6" aria-hidden="true" />
              </span>
            }
          />
        </Card>
      ) : (
        <ul aria-label={STOCK.title} className="grid gap-2 lg:grid-cols-2 lg:gap-3">
          {items.map((item) => (
            <InventoryRow
              key={item.id}
              item={item}
              onEdit={onEditItem}
              onAdjust={onAdjustItem}
              onStep={handleStep}
            />
          ))}
        </ul>
      )}
      <p ref={regionRef} role="status" aria-live="polite" aria-atomic="true" className="sr-only" />
    </>
  );
}
