"use client";

import type { KeyboardEvent } from "react";

import { cn } from "../lib";

export type SegmentedOption<T extends string | number> = { value: T; label: string };

type SegmentedControlProps<T extends string | number> = {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** 그룹 이름. 화면에 라벨이 없으니 꼭 넣어요 */
  "aria-label": string;
  className?: string;
};

/** 화살표로 옮기면 바로 선택돼요. 끝에서는 반대쪽 끝으로 돌아가요 (radiogroup 관례). */
function nextIndex(key: string, current: number, length: number): number | null {
  if (key === "ArrowRight" || key === "ArrowDown") return (current + 1) % length;
  if (key === "ArrowLeft" || key === "ArrowUp") return (current - 1 + length) % length;
  if (key === "Home") return 0;
  if (key === "End") return length - 1;
  return null;
}

/** 2~3개 중 하나를 고르는 전환 (매출|지출, 7일|30일). `role="radiogroup"` + roving tabindex. */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  "aria-label": ariaLabel,
  className,
}: SegmentedControlProps<T>) {
  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = nextIndex(event.key, index, options.length);
    const option = next === null ? undefined : options[next];
    if (!option) return;
    event.preventDefault();
    onChange(option.value);
    const radios = event.currentTarget.parentElement?.querySelectorAll<HTMLElement>("[role=radio]");
    radios?.[next ?? 0]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn("inline-flex h-11 rounded-control bg-surface-sunken p-1", className)}
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "duration-fast min-w-14 rounded-control px-3 text-label transition-colors ease-standard",
              selected ? "bg-surface text-text" : "text-text-sub hover:text-text",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
