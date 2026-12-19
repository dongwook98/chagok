"use client";

import { type KeyboardEvent, type Ref, useId } from "react";

import { applyKeypadText, cn, keypadActionFromKey } from "@/shared/lib";

type QuantityFieldProps = {
  label: string;
  /** 입력 중인 수량 문자열 (`"1.5"`). 숫자로는 제출할 때 바꿔요 (DOMAIN 4) */
  value: string;
  onChange: (value: string) => void;
  /** 단위 라벨 (`개` `kg` `L`) */
  unitLabel: string;
  /** true면 OS 키보드를 막고 화면 `NumberKeypad`로 입력해요 (<768). false면 직접 타이핑 */
  keypadMode: boolean;
  /** 필드 아래 오류. 있으면 `aria-invalid` + `aria-describedby` */
  error?: string;
  ref?: Ref<HTMLInputElement>;
};

/**
 * 재고 조정량 입력 (큰 숫자 `text-display-sm`). `MoneyField`의 수량판이에요 (INPUT-UX 1):
 * - 키패드 모드: `readOnly` + `inputMode="none"`. 포커스·라벨은 유지하고 물리 키보드 숫자·`.`·Backspace는 키패드와 같아요
 * - 직접 입력: `inputMode="decimal"`. 소수점 한 번·둘째 자리·정수 8자리를 넘는 입력은 통째로 무시해요
 */
export function QuantityField({
  label,
  value,
  onChange,
  unitLabel,
  keypadMode,
  error,
  ref,
}: QuantityFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!keypadMode || event.ctrlKey || event.metaKey || event.altKey) return;
    const action = keypadActionFromKey(event.key, "decimal");
    if (!action) return;
    event.preventDefault();
    onChange(applyKeypadText(value, action, "decimal"));
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-label text-text-sub">
        {label}
      </label>
      <div
        className={cn(
          "flex h-16 items-center gap-1 rounded-control bg-surface-sunken px-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary",
          error && "outline-2 outline-offset-0 outline-danger",
        )}
      >
        <input
          ref={ref}
          id={id}
          type="text"
          inputMode={keypadMode ? "none" : "decimal"}
          autoComplete="off"
          readOnly={keypadMode}
          placeholder="0"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          value={value}
          onChange={(event) => {
            if (keypadMode) return;
            const raw = event.target.value.trim();
            // 키패드와 같은 규칙으로 한 글자씩 다시 쌓아서, 규칙을 어기는 입력(붙여넣기 포함)은 통째로 무시해요
            let rebuilt = "";
            for (const char of raw) {
              const action = keypadActionFromKey(char, "decimal");
              const next = action ? applyKeypadText(rebuilt, action, "decimal") : rebuilt;
              if (!action || next === rebuilt) return;
              rebuilt = next;
            }
            onChange(rebuilt);
          }}
          onKeyDown={handleKeyDown}
          className="num min-w-0 flex-1 bg-transparent text-right text-display-sm text-text outline-none placeholder:text-text-disabled read-only:cursor-default"
        />
        <span aria-hidden="true" className="shrink-0 text-title-2 text-text-sub">
          {unitLabel}
        </span>
      </div>
      {error ? (
        <p id={errorId} className="text-caption text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
