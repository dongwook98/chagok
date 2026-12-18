"use client";

import { type FormEvent, useState } from "react";

import { INVENTORY_UNIT_LABELS, type InventoryItem } from "@chagok/contracts";

import { ApiError, getErrorMessage } from "@/shared/api";
import { BTN, STOCK, VAL } from "@/shared/config";
import {
  applyKeypadText,
  formatQuantity,
  type KeypadAction,
  useMediaQuery,
  WIDE_QUERY,
} from "@/shared/lib";
import { Button, NumberKeypad, SegmentedControl, type SegmentedOption } from "@/shared/ui";

import { useAdjustStock } from "../api/use-adjust-stock";
import { useAnnouncer } from "../hooks/use-announcer";
import { type AdjustDirection, DEFAULT_DIRECTION, getAdjustPreview } from "../model/adjust-preview";
import { QuantityField } from "./QuantityField";

const DIRECTIONS: readonly SegmentedOption<AdjustDirection>[] = [
  { value: "decrease", label: STOCK.direction.decrease },
  { value: "increase", label: STOCK.direction.increase },
];

type AdjustStockPanelProps = {
  item: InventoryItem;
  /** 이 단계에 오기 전에 이미 dirty인지 (품목을 직접 골랐으면 true) */
  baseDirty: boolean;
  /** 있으면 "다른 품목" 버튼이 생겨요 (품목 선택부터 시작한 경우) */
  onChangeItem?: () => void;
  onDone: () => void;
  onCancel?: () => void;
  onDirtyChange?: (isDirty: boolean) => void;
};

/**
 * 재고 조정 2단계: 품목 이름·현재 수량 → 줄이기|늘리기 → 수량(키패드 `decimal` / 데스크탑 직접 입력) → 조정 후 미리보기 → 저장.
 * - 저장은 `useAdjustStock`(낙관적)이에요. 응답 전 캐시가 바뀌어도 미리보기가 두 번 빠지지 않게 저장 순간의 수량을 붙잡아 둬요.
 * - 실패하면 시트를 유지하고 값을 보존해요. 오류 토스트는 훅이 띄우고, 폼은 같은 문구를 인라인으로도 보여줘요.
 */
export function AdjustStockPanel({
  item,
  baseDirty,
  onChangeItem,
  onDone,
  onCancel,
  onDirtyChange,
}: AdjustStockPanelProps) {
  const isWide = useMediaQuery(WIDE_QUERY);
  const unit = INVENTORY_UNIT_LABELS[item.unit];
  const [direction, setDirection] = useState<AdjustDirection>(DEFAULT_DIRECTION);
  const [text, setText] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  // 저장 중에는 낙관적 갱신 전 수량으로 미리보기를 계산해요
  const [frozenQuantity, setFrozenQuantity] = useState<number | null>(null);
  const adjust = useAdjustStock(item.id);
  const { regionRef, announce } = useAnnouncer();

  const current = frozenQuantity ?? item.quantity;
  const preview = getAdjustPreview({ current, text, direction });
  // 빈 수량은 저장을 시도한 뒤에만 오류로 보여줘요. 부족·자릿수 오류는 미리보기라 바로 보여요
  const fieldError =
    !preview.valid && (submitted || preview.error !== VAL.delta.required)
      ? preview.error
      : undefined;
  const afterText = formatQuantity(preview.valid ? preview.after : current, unit);

  function change(next: { direction?: AdjustDirection; text?: string }) {
    const nextDirection = next.direction ?? direction;
    const nextText = next.text ?? text;
    setDirection(nextDirection);
    setText(nextText);
    setServerError(null);
    onDirtyChange?.(baseDirty || nextText !== "" || nextDirection !== DEFAULT_DIRECTION);
    const nextPreview = getAdjustPreview({ current, text: nextText, direction: nextDirection });
    announce(
      nextPreview.valid
        ? STOCK.after(formatQuantity(nextPreview.after, unit))
        : nextPreview.error === VAL.delta.required
          ? STOCK.after(formatQuantity(current, unit))
          : nextPreview.error,
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (!preview.valid || adjust.isPending) return;
    setFrozenQuantity(item.quantity);
    adjust.mutate(
      { delta: preview.delta },
      {
        onSuccess: () => {
          onDirtyChange?.(false);
          onDone();
        },
        onError: (error) => {
          setFrozenQuantity(null);
          setServerError(
            error instanceof ApiError && error.code === "INSUFFICIENT_STOCK"
              ? VAL.delta.insufficient
              : getErrorMessage(error),
          );
        },
      },
    );
  }

  return (
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit} noValidate>
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 pb-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-title-3 break-words text-text">{item.name}</p>
            <p className="num text-label text-text-sub">
              {STOCK.current(formatQuantity(current, unit))}
            </p>
          </div>
          {onChangeItem ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={onChangeItem}
              disabled={adjust.isPending}
              className="-mr-2 shrink-0"
            >
              {STOCK.picker.change}
            </Button>
          ) : null}
        </div>
        <SegmentedControl
          aria-label={STOCK.direction.label}
          options={DIRECTIONS}
          value={direction}
          onChange={(value) => change({ direction: value })}
          className="w-full [&>button]:flex-1"
        />
        <QuantityField
          label={STOCK.quantityLabel}
          value={text}
          onChange={(value) => change({ text: value })}
          unitLabel={unit}
          keypadMode={!isWide}
          error={fieldError}
        />
        <p
          className={
            preview.valid ? "num text-title-3 text-text" : "num text-title-3 text-text-sub"
          }
        >
          {STOCK.after(afterText)}
        </p>
        <p
          ref={regionRef}
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="sr-only"
        />
        {serverError && serverError !== fieldError ? (
          <p
            role="alert"
            className="rounded-control bg-danger-tint px-4 py-3 text-label text-danger"
          >
            {serverError}
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-col gap-3 px-5 pb-5">
        {isWide ? null : (
          <NumberKeypad
            variant="decimal"
            disabled={adjust.isPending}
            onInput={(action: KeypadAction) =>
              change({ text: applyKeypadText(text, action, "decimal") })
            }
          />
        )}
        <div className="flex gap-2">
          {isWide && onCancel ? (
            <Button
              variant="secondary"
              size="lg"
              className="flex-1"
              onClick={onCancel}
              disabled={adjust.isPending}
            >
              {BTN.cancel}
            </Button>
          ) : null}
          <Button
            type="submit"
            size="lg"
            className="flex-1"
            loading={adjust.isPending}
            disabled={!preview.valid}
          >
            {BTN.save}
          </Button>
        </div>
      </div>
    </form>
  );
}
