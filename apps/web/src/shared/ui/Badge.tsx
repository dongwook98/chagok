import type { ComponentProps } from "react";

import { cn } from "../lib";

export type BadgeTone = "neutral" | "primary" | "warning" | "expense";

const TONES: Record<BadgeTone, string> = {
  neutral: "bg-surface-sunken text-text-sub",
  primary: "bg-primary-tint text-primary",
  warning: "bg-warning-tint text-warning",
  expense: "bg-expense-tint text-expense",
};

type BadgeProps = ComponentProps<"span"> & { tone?: BadgeTone };

/** 상태 표시 알약. 색만으로 구분하지 않도록 문구(와 필요하면 아이콘)를 함께 넣어요. */
export function Badge({ tone = "neutral", className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-micro whitespace-nowrap",
        TONES[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
