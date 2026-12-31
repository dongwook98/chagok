"use client";

import type { KeyboardEvent } from "react";

import { cn } from "@/shared/lib";

type ChoiceChipsProps<T extends string> = {
  /** 보여줄 순서대로 */
  options: readonly T[];
  labels: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
  /** 그룹 이름을 가리키는 라벨 요소 id */
  labelledBy: string;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
};

/** 칩으로 하나 고르는 그룹 (업종·과세 유형, `role="radiogroup"`). 선택된 칩만 Tab을 받고, 화살표로 옮기면 바로 선택돼요(radiogroup 관례) */
export function ChoiceChips<T extends string>({
  options,
  labels,
  value,
  onChange,
  labelledBy,
  disabled,
  invalid,
  describedBy,
}: ChoiceChipsProps<T>) {
  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = options.length;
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
    const option = next === null ? undefined : options[next];
    if (next === null || option === undefined) return;
    event.preventDefault();
    onChange(option);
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
      {options.map((option, index) => {
        const selected = option === value;
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option)}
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
            {labels[option]}
          </button>
        );
      })}
    </div>
  );
}
