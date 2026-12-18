"use client";

import { type KeyboardEvent, type Ref, useId } from "react";

import {
  applyKeypadWon,
  cn,
  formatWonDigits,
  keypadActionFromKey,
  useMediaQuery,
  WIDE_QUERY,
} from "../lib";

type MoneyFieldProps = {
  label: string;
  /** 정수 원. 폼 상태에는 숫자만 넣어요 (DOMAIN 3) */
  value: number;
  onChange: (value: number) => void;
  onBlur?: () => void;
  name?: string;
  /** 필드 아래 오류 문구 (`VAL.*`). 있으면 `aria-invalid` + `aria-describedby`로 연결돼요 */
  error?: string;
  /** 오류 아래 보조 설명 */
  hint?: string;
  disabled?: boolean;
  /** 마감한 날처럼 값을 볼 수만 있을 때 */
  readOnly?: boolean;
  /** 라벨을 화면에서 숨기고 스크린 리더에만 읽혀요 (행 안에서 이미 이름이 보일 때) */
  hideLabel?: boolean;
  /** `display`는 모바일 시트에서 키패드 입력의 큰 금액 표시 (`text-display-sm`) */
  size?: "field" | "display";
  ref?: Ref<HTMLInputElement>;
};

/**
 * 금액 입력 (정수 원, ≤ 9,999,999,999). 입력하는 동안 쉼표로 끊어 보여줘요 (`1,234,000`).
 * 입력 방식은 한 컴포넌트가 정해요 (INPUT-UX 1, 기준 `WIDE_QUERY` = 768):
 * - ≥768: 직접 타이핑 (`inputMode="numeric"`). 숫자만 받고 넘치는 입력은 조용히 무시해요
 * - <768: OS 키보드를 막고(`readOnly` + `inputMode="none"`) `NumberKeypad`로 입력해요.
 *   `readOnly`여도 포커스·`aria-label`은 유지하고, 물리 키보드의 숫자·Backspace는 키패드와 똑같이 동작해요.
 */
export function MoneyField({
  label,
  value,
  onChange,
  onBlur,
  name,
  error,
  hint,
  disabled,
  readOnly,
  hideLabel,
  size = "field",
  ref,
}: MoneyFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const isWide = useMediaQuery(WIDE_QUERY);
  const keypadMode = !isWide;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ");

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!keypadMode || readOnly || disabled) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const action = keypadActionFromKey(event.key, "money");
    if (!action) return;
    event.preventDefault();
    onChange(applyKeypadWon(value, action));
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={cn("text-label text-text-sub", hideLabel && "sr-only")}>
        {label}
      </label>
      <div
        className={cn(
          "flex items-center gap-1 rounded-control bg-surface-sunken px-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary",
          size === "display" ? "h-16" : "h-14",
          error && "outline-2 outline-offset-0 outline-danger",
        )}
      >
        <input
          ref={ref}
          id={id}
          name={name}
          type="text"
          inputMode={keypadMode ? "none" : "numeric"}
          autoComplete="off"
          readOnly={keypadMode || readOnly}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          value={formatWonDigits(String(value))}
          onChange={(event) => {
            if (keypadMode) return;
            const digits = event.target.value.replace(/\D/g, "");
            // 10자리를 넘는 입력은 조용히 무시해요
            if (digits.length > 10) return;
            onChange(Number(digits || "0"));
          }}
          onBlur={onBlur}
          onFocus={(event) => event.target.select()}
          onKeyDown={handleKeyDown}
          className={cn(
            "num min-w-0 flex-1 bg-transparent text-right text-text outline-none read-only:cursor-default disabled:text-text-disabled",
            size === "display" ? "text-display-sm" : "text-title-3",
          )}
        />
        <span
          aria-hidden="true"
          className={cn(
            "shrink-0 text-text-sub",
            size === "display" ? "text-title-2" : "text-body",
          )}
        >
          원
        </span>
      </div>
      {error ? (
        <p id={errorId} className="text-caption text-danger">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className="text-caption text-text-sub">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
