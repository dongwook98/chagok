"use client";

import type { KeyboardEvent } from "react";

import { BUSINESS_TYPE_LABELS, BUSINESS_TYPES, type BusinessType } from "@chagok/contracts";

import { cn } from "@/shared/lib";

type BusinessTypeChipsProps = {
  value: BusinessType;
  onChange: (value: BusinessType) => void;
  /** 그룹 이름을 가리키는 라벨 요소 id */
  labelledBy: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
};

/** 업종 칩 5개 (`role="radiogroup"`). 선택된 칩만 Tab을 받고, 화살표로 옮기면 바로 선택돼요(radiogroup 관례) */
export function BusinessTypeChips({
  value,
  onChange,
  labelledBy,
  disabled,
  invalid,
  describedBy,
}: BusinessTypeChipsProps) {
  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = BUSINESS_TYPES.length;
    const next =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? (index + 1) % count
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? (index - 1 + count) % count
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? count - 1
              : null;
    const type = next === null ? undefined : BUSINESS_TYPES[next];
    if (next === null || !type) return;
    event.preventDefault();
    onChange(type);
    event.currentTarget.parentElement?.querySelectorAll<HTMLElement>("[role=radio]")[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className="flex flex-wrap gap-2"
    >
      {BUSINESS_TYPES.map((type, index) => {
        const selected = type === value;
        return (
          <button
            key={type}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(type)}
            onKeyDown={(event) => move(event, index)}
            className={cn(
              "duration-fast flex min-h-11 items-center justify-center rounded-full px-4 whitespace-nowrap transition-colors ease-standard",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
              selected
                ? "bg-primary-tint text-body-strong text-primary"
                : "bg-surface-sunken text-body text-text-sub hover:text-text",
              disabled && "cursor-not-allowed text-text-disabled",
            )}
          >
            {BUSINESS_TYPE_LABELS[type]}
          </button>
        );
      })}
    </div>
  );
}
