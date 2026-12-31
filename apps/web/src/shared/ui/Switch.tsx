"use client";

import type { ComponentProps } from "react";

import { cn } from "../lib";

type SwitchProps = Omit<ComponentProps<"button">, "type" | "role" | "onChange" | "children"> & {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
};

/**
 * 켜고 끄는 스위치 (`role="switch"` + `aria-checked`). 이름은 `aria-label`이나 `aria-labelledby`로 꼭 넣어요.
 * 켜짐은 손잡이가 오른쪽·트랙이 `primary`, 꺼짐은 왼쪽·트랙이 `surface-sunken`이라 색만으로 구분하지 않아요.
 * 터치 영역은 44px 이상이고, Space·Enter로 바꿔요 (button 기본 동작).
 */
export function Switch({
  checked,
  onCheckedChange,
  disabled,
  className,
  onClick,
  ...props
}: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) onCheckedChange(!checked);
      }}
      className={cn(
        "group flex h-11 min-w-12 shrink-0 items-center justify-center rounded-full",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        "disabled:cursor-not-allowed",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn(
          "duration-fast flex h-7 w-12 items-center rounded-full border-2 px-0.5 transition-colors ease-standard",
          checked
            ? "border-primary bg-primary group-disabled:border-text-disabled group-disabled:bg-text-disabled"
            : "border-text-sub bg-surface-sunken group-disabled:border-text-disabled",
        )}
      >
        <span
          className={cn(
            "duration-fast size-5 rounded-full transition-transform ease-standard",
            checked
              ? "translate-x-5 bg-primary-foreground"
              : "translate-x-0 bg-text-sub group-disabled:bg-text-disabled",
          )}
        />
      </span>
    </button>
  );
}
