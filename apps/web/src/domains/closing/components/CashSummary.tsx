import { Check } from "lucide-react";

import { CLOSING } from "@/shared/config";
import { cn, formatWon } from "@/shared/lib";
import { Amount } from "@/shared/ui";

import { useDebouncedValue } from "../hooks/use-debounced-value";
import { cashDiffKind } from "../model/cash";

type CashSummaryProps = {
  cashExpected: number;
  /** 실제 현금을 아직 안 셌으면 `null` → 예상 현금을 핵심 숫자로 보여줘요 */
  cashDiff: number | null;
};

function diffText(diff: number): string {
  const kind = cashDiffKind(diff);
  if (kind === "zero") return CLOSING.diff.zero;
  const abs = formatWon(Math.abs(diff));
  return kind === "minus" ? CLOSING.diff.minus(abs) : CLOSING.diff.plus(abs);
}

/**
 * 현금 시재 카드의 핵심 숫자 (CLOSING 1·6): 차액 `+2,000원`/`-2,000원` + 한 줄 설명, 실제 현금 전에는 예상 현금.
 * 부족·남음은 경고색 없이 부호와 문구로만, 딱 맞으면 `primary` + 체크예요.
 * 스크린 리더에는 300ms 디바운스한 문장 하나만 알려요 ("차액 2,000원 부족해요").
 */
export function CashSummary({ cashExpected, cashDiff }: CashSummaryProps) {
  const announcement =
    cashDiff === null
      ? CLOSING.announceExpected(formatWon(cashExpected))
      : CLOSING.announceDiff(diffText(cashDiff));
  const debounced = useDebouncedValue(announcement, 300);
  const zero = cashDiff === 0;

  return (
    <div className="flex flex-col gap-1 border-t border-border pt-4">
      <div className="flex items-baseline justify-between gap-3" aria-hidden="true">
        <span className="text-body-strong text-text">
          {cashDiff === null ? CLOSING.cashExpected : CLOSING.cashDiff}
        </span>
        {cashDiff === null ? (
          <Amount value={cashExpected} className="text-display-sm lg:text-display" />
        ) : (
          <Amount
            value={cashDiff}
            signed={cashDiff !== 0}
            tone={zero ? "income" : "default"}
            className="text-display-sm lg:text-display"
          />
        )}
      </div>
      {cashDiff === null ? null : (
        <p
          aria-hidden="true"
          className={cn(
            "flex items-center justify-end gap-1 text-label",
            zero ? "text-primary" : "text-text",
          )}
        >
          {zero ? <Check className="size-4" aria-hidden="true" /> : null}
          {diffText(cashDiff)}
        </p>
      )}
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {debounced}
      </p>
    </div>
  );
}
