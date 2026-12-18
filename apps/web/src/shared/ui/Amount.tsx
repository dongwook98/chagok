import type { HTMLAttributes } from "react";

import { cn, formatSignedWon, formatWon } from "../lib";

export type AmountTone = "default" | "income" | "expense" | "sub";

const TONES: Record<AmountTone, string> = {
  default: "text-text",
  income: "text-primary",
  expense: "text-expense",
  sub: "text-text-sub",
};

type AmountProps = Omit<HTMLAttributes<HTMLSpanElement>, "children"> & {
  value: number;
  tone?: AmountTone;
  /** true면 +52,000원 / -3,000원 형식 */
  signed?: boolean;
};

/** 금액 표시. 크기는 className(text-display-sm 등)으로 정해요. */
export function Amount({
  value,
  tone = "default",
  signed = false,
  className,
  ...props
}: AmountProps) {
  return (
    <span className={cn("num", TONES[tone], className)} {...props}>
      {signed ? formatSignedWon(value) : formatWon(value)}
    </span>
  );
}
