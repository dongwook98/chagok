"use client";

import { type KeyboardEvent, type Ref, useId } from "react";

import { BUSINESS_TYPE_LABELS, BUSINESS_TYPES, type BusinessType } from "@chagok/contracts";

import { AUTH } from "@/shared/config";
import { cn } from "@/shared/lib";

type BusinessTypeChipsProps = {
  value: BusinessType | undefined;
  onChange: (value: BusinessType) => void;
  onBlur?: () => void;
  error?: string;
  readOnly?: boolean;
  /** 지금 포커스를 받는 칩(선택된 칩, 없으면 첫 칩). 폼이 첫 오류로 포커스를 옮길 때 써요 */
  ref?: Ref<HTMLButtonElement>;
};

const KEY_STEP: Record<string, number> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

/**
 * 업종 칩 (`radiogroup`, AUTH 2·7). 모바일 2열, 넓으면 3열.
 * 선택은 `bg-primary-tint text-primary` + 굵은 글자로, 색만으로 구분하지 않아요. 화살표로 옮기면 바로 선택돼요.
 */
export function BusinessTypeChips({
  value,
  onChange,
  onBlur,
  error,
  readOnly,
  ref,
}: BusinessTypeChipsProps) {
  const labelId = useId();
  const errorId = useId();
  const focusIndex = value ? BUSINESS_TYPES.indexOf(value) : 0;

  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = KEY_STEP[event.key];
    if (step === undefined) return;
    event.preventDefault();
    if (readOnly) return;
    const count = BUSINESS_TYPES.length;
    const next = (index + step + count) % count;
    const nextType = BUSINESS_TYPES[next];
    if (!nextType) return;
    onChange(nextType);
    event.currentTarget.parentElement?.querySelectorAll<HTMLElement>("[role=radio]")[next]?.focus();
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span id={labelId} className="text-label text-text">
        {AUTH.field.businessType}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        aria-readonly={readOnly || undefined}
        onBlur={(event) => {
          // 칩 사이를 옮겨 다닐 때가 아니라 그룹을 떠날 때만 검증해요
          if (!event.currentTarget.contains(event.relatedTarget)) onBlur?.();
        }}
        className="grid grid-cols-2 gap-2 sm:grid-cols-3"
      >
        {BUSINESS_TYPES.map((type, index) => {
          const selected = type === value;
          return (
            <button
              key={type}
              ref={index === focusIndex ? ref : undefined}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={index === focusIndex ? 0 : -1}
              onClick={() => {
                if (!readOnly) onChange(type);
              }}
              onKeyDown={(event) => move(event, index)}
              className={cn(
                "duration-fast min-h-12 scroll-mb-32 rounded-control px-3 transition-colors ease-standard",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                selected
                  ? "bg-primary-tint text-body-strong text-primary"
                  : "bg-surface-sunken text-body text-text-sub hover:text-text",
                readOnly && "cursor-default",
              )}
            >
              {BUSINESS_TYPE_LABELS[type]}
            </button>
          );
        })}
      </div>
      {error ? (
        <p id={errorId} className="text-caption text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
