import { SALES } from "@/shared/config";
import { formatWon } from "@/shared/lib";
import { Amount } from "@/shared/ui";

import { useDebouncedValue } from "../hooks/use-debounced-value";

type SaleTotalProps = {
  /** 입력 중 미리보기 합계 — 저장되는 값이 아니에요 (DOMAIN 3). 저장 후 합계는 서버 `total`이에요 */
  previewTotal: number;
  error?: string;
  errorId: string;
};

/** 폼의 핵심 숫자 "합계". 스크린 리더에는 300ms 디바운스해서 알려요 (QUICK-ENTRY 8) */
export function SaleTotal({ previewTotal, error, errorId }: SaleTotalProps) {
  const announced = useDebouncedValue(previewTotal, 300);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3 px-2">
        <span className="text-label text-text-sub">{SALES.form.total}</span>
        <Amount value={previewTotal} className="text-display-sm" />
      </div>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {SALES.form.totalAnnounce(formatWon(announced))}
      </p>
      {error ? (
        <p id={errorId} role="alert" className="px-2 text-right text-caption text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
