"use client";

import { Delete } from "lucide-react";
import type { KeyboardEvent, ReactNode } from "react";

import { cn, type KeypadAction, keypadActionFromKey, type KeypadVariant } from "../lib";

type NumberKeypadProps = {
  /** `money`: 마지막 줄 "00 · 0 · ⌫", `decimal`: "00" 자리가 "." (재고 수량) */
  variant?: KeypadVariant;
  onInput: (action: KeypadAction) => void;
  disabled?: boolean;
  className?: string;
};

const KEY =
  "duration-fast flex h-14 items-center justify-center rounded-control bg-surface-sunken text-title-3 text-text transition-colors ease-standard hover:bg-border active:bg-border disabled:cursor-not-allowed disabled:text-text-disabled";

type KeyDef = { label: ReactNode; ariaLabel: string; action: KeypadAction };

function digitKey(digit: string): KeyDef {
  return { label: digit, ariaLabel: digit, action: { type: "digit", digit } };
}

function keysFor(variant: KeypadVariant): KeyDef[] {
  const left: KeyDef =
    variant === "decimal"
      ? { label: ".", ariaLabel: "소수점", action: { type: "dot" } }
      : { label: "00", ariaLabel: "0 두 개", action: { type: "doubleZero" } };
  return [
    ...["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(digitKey),
    left,
    digitKey("0"),
    {
      label: <Delete className="size-6" aria-hidden="true" />,
      ariaLabel: "지우기",
      action: { type: "backspace" },
    },
  ];
}

/**
 * 모바일 시트의 숫자 키패드 (3×4, 키 높이 56px). 입력 문자열은 가지고 있지 않고 동작(`onInput`)만 알려줘요.
 * 폼은 `applyKeypadWon`(금액)·`applyKeypadText`(수량)로 값을 바꿔요 — 둘 다 `@/shared/lib`.
 * 키패드 키에 포커스가 있을 때 물리 키보드의 숫자·Backspace도 같은 동작이에요 (Enter·Space는 버튼 기본 동작).
 * 길게 눌러 전체 지우기는 설계서에 없어서 만들지 않았어요.
 */
export function NumberKeypad({
  variant = "money",
  onInput,
  disabled,
  className,
}: NumberKeypadProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled || event.ctrlKey || event.metaKey || event.altKey) return;
    const action = keypadActionFromKey(event.key, variant);
    if (!action) return;
    event.preventDefault();
    onInput(action);
  }

  return (
    <div
      role="group"
      aria-label="숫자 키패드"
      onKeyDown={handleKeyDown}
      className={cn("grid grid-cols-3 gap-2", className)}
    >
      {keysFor(variant).map((key) => (
        <button
          key={key.ariaLabel}
          type="button"
          aria-label={key.ariaLabel}
          disabled={disabled}
          onClick={() => onInput(key.action)}
          className={KEY}
        >
          {key.label}
        </button>
      ))}
    </div>
  );
}
