"use client";

import { Minus, Plus, TriangleAlert } from "lucide-react";
import { type MouseEvent, useId } from "react";

import { INVENTORY_UNIT_LABELS, type InventoryItem, MAX_QUANTITY } from "@chagok/contracts";

import { LABEL, STOCK, VAL } from "@/shared/config";
import { addQuantity, formatQuantity, toCenti } from "@/shared/lib";
import { Badge } from "@/shared/ui";

import { useAdjustStock } from "../api/use-adjust-stock";

type InventoryRowProps = {
  item: InventoryItem;
  /** 이름 영역을 누르면 품목 편집 시트 */
  onEdit: (itemId: string) => void;
  /** 수량을 누르면 직접 조정 시트 */
  onAdjust: (itemId: string) => void;
  /** [+]/[−]를 눌렀을 때 (낙관적으로 계산한 새 수량). 라이브 영역 알림과 부족 필터 유지에 써요 */
  onStep: (item: InventoryItem, quantity: number) => void;
};

const STEP_BUTTON =
  "duration-fast flex size-11 shrink-0 items-center justify-center rounded-control bg-surface-sunken text-text transition-colors ease-standard hover:bg-border active:bg-border aria-disabled:cursor-not-allowed aria-disabled:text-text-disabled aria-disabled:hover:bg-surface-sunken";

/**
 * 재고 품목 행 (INVENTORY 2): 이름·최소 수량·재고 부족 배지 + `[−] 수량 [+]` 스테퍼.
 * - 한 번 탭 = ±1 (`useAdjustStock` 낙관적 업데이트, 같은 품목 연속 탭은 순서대로 보내요)
 * - 현재 수량 < 1이면 [−]는 `aria-disabled` + 이유 연결 (포커스는 남겨서 이유를 읽을 수 있어요)
 * - 탭 뒤 정렬이 바뀌어 행이 움직여도 포커스는 눌렀던 버튼에 남아요 (연속 탭 편의)
 */
export function InventoryRow({ item, onEdit, onAdjust, onStep }: InventoryRowProps) {
  const reasonId = useId();
  const adjust = useAdjustStock(item.id);
  const unit = INVENTORY_UNIT_LABELS[item.unit];
  const quantityText = formatQuantity(item.quantity, unit);
  const canDecrease = toCenti(item.quantity) >= 100;
  // 최대 수량을 넘기면 서버가 거절하고, 낙관적 반영도 건너뛰어서 롤백이 값을 틀리게 만들어요. 미리 막아요
  const canIncrease = toCenti(addQuantity(item.quantity, 1)) <= toCenti(MAX_QUANTITY);
  const maxReasonId = useId();

  function step(delta: 1 | -1, event: MouseEvent<HTMLButtonElement>) {
    if ((delta < 0 && !canDecrease) || (delta > 0 && !canIncrease)) return;
    const button = event.currentTarget;
    adjust.mutate({ delta });
    onStep(item, addQuantity(item.quantity, delta));
    requestAnimationFrame(() => {
      if (button.isConnected && document.activeElement !== button) button.focus();
    });
  }

  return (
    <li className="flex min-h-16 items-center gap-3 rounded-card bg-surface py-2 pr-3 pl-4">
      <button
        type="button"
        onClick={() => onEdit(item.id)}
        className="duration-fast -my-1 -ml-2 min-w-0 flex-1 rounded-control px-2 py-1 text-left transition-colors hover:bg-surface-sunken"
      >
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-body-strong break-words text-text">{item.name}</span>
          {item.isLow ? (
            <Badge tone="warning">
              <TriangleAlert className="size-3.5" aria-hidden="true" />
              {LABEL.lowStock}
            </Badge>
          ) : null}
        </span>
        <span className="num block text-label text-text-sub">
          {LABEL.lowStockMin(formatQuantity(item.minQuantity, unit))}
        </span>
      </button>
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          aria-label={STOCK.stepper.decrease(item.name, unit)}
          aria-disabled={canDecrease ? undefined : true}
          aria-describedby={canDecrease ? undefined : reasonId}
          onClick={(event) => step(-1, event)}
          className={STEP_BUTTON}
        >
          <Minus className="size-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={STOCK.stepper.adjust(item.name, quantityText)}
          onClick={() => onAdjust(item.id)}
          className="duration-fast num h-11 min-w-20 rounded-control px-1 text-body-strong text-text transition-colors hover:bg-surface-sunken"
        >
          {quantityText}
        </button>
        <button
          type="button"
          aria-label={STOCK.stepper.increase(item.name, unit)}
          aria-disabled={canIncrease ? undefined : true}
          aria-describedby={canIncrease ? undefined : maxReasonId}
          onClick={(event) => step(1, event)}
          className={STEP_BUTTON}
        >
          <Plus className="size-5" aria-hidden="true" />
        </button>
        {canDecrease ? null : (
          <span id={reasonId} className="sr-only">
            {STOCK.stepper.cannotDecrease}
          </span>
        )}
        {canIncrease ? null : (
          <span id={maxReasonId} className="sr-only">
            {VAL.quantity.max}
          </span>
        )}
      </div>
    </li>
  );
}
