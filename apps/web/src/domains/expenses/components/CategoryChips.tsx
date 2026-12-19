"use client";

import type { KeyboardEvent } from "react";

import { cn } from "@/shared/lib";

export type CategoryChipOption = {
  /** "전체"는 `null` */
  value: string | null;
  label: string;
  /** 보관된 카테고리: 선택된 상태로 보일 수는 있지만 새로 고를 수 없어요 */
  disabled?: boolean;
  /** 칩 아래 보조 문구 (`label text-sub`) */
  hint?: string;
};

type CategoryChipsProps = {
  options: readonly CategoryChipOption[];
  value: string | null;
  onChange: (value: string | null) => void;
  "aria-label": string;
  /** 마감한 날처럼 볼 수만 있을 때 */
  readOnly?: boolean;
  invalid?: boolean;
  describedBy?: string;
  className?: string;
};

/**
 * 가로 스크롤 카테고리 칩 (`role="radiogroup"`, EXPENSES 2·QUICK-ENTRY 2단계-B).
 * 선택은 `bg-primary-tint text-primary` + 체크 대신 굵은 글자로, 색만으로 구분하지 않아요.
 * 화살표로 옮기면 바로 선택돼요(radiogroup 관례). 비활성 칩은 건너뛰어요.
 */
export function CategoryChips({
  options,
  value,
  onChange,
  "aria-label": ariaLabel,
  readOnly,
  invalid,
  describedBy,
  className,
}: CategoryChipsProps) {
  const selectedIndex = options.findIndex((option) => option.value === value);
  const focusIndex = selectedIndex >= 0 ? selectedIndex : 0;

  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (step === 0) return;
    event.preventDefault();
    if (readOnly) return;
    const count = options.length;
    for (let offset = 1; offset <= count; offset += 1) {
      const next = (index + step * offset + count * count) % count;
      const option = options[next];
      if (option && !option.disabled) {
        onChange(option.value);
        const radios =
          event.currentTarget.parentElement?.querySelectorAll<HTMLElement>("[role=radio]");
        radios?.[next]?.focus();
        return;
      }
    }
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      aria-readonly={readOnly || undefined}
      className={cn("-mx-1 flex gap-2 overflow-x-auto px-1 py-1", className)}
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        const inactive = option.disabled || readOnly;
        return (
          <button
            key={option.value ?? "all"}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-disabled={inactive || undefined}
            tabIndex={index === focusIndex ? 0 : -1}
            onClick={() => {
              if (!inactive) onChange(option.value);
            }}
            onKeyDown={(event) => move(event, index)}
            className={cn(
              "duration-fast flex min-h-11 shrink-0 flex-col items-center justify-center rounded-full px-4 whitespace-nowrap transition-colors ease-standard",
              selected
                ? "bg-primary-tint text-body-strong text-primary"
                : "bg-surface-sunken text-body text-text-sub",
              !selected && !inactive && "hover:text-text",
              inactive && !selected && "cursor-not-allowed text-text-disabled",
              inactive && "cursor-default",
            )}
          >
            <span>{option.label}</span>
            {option.hint ? <span className="text-micro text-text-sub">{option.hint}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
