import type { SalesEntry, SalesListParams } from "@chagok/contracts";
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from "@chagok/contracts";

import { SALES } from "@/shared/config";
import { formatWon } from "@/shared/lib";
import { Amount, Card } from "@/shared/ui";

import { formatPeriod } from "../model/period";
import { describeMethods, sumSales } from "../model/sales-list";

type SalesSummaryCardProps = {
  params: SalesListParams;
  items: readonly SalesEntry[];
};

/** 기간 매출 합계 + 결제수단별 합계 (모바일은 한 줄 요약, ≥1024는 4행). 값이 바뀌면 라이브 영역으로 알려요 */
export function SalesSummaryCard({ params, items }: SalesSummaryCardProps) {
  const { total, byMethod } = sumSales(items);
  return (
    <Card as="section" aria-labelledby="sales-summary-title" className="flex flex-col gap-2">
      <h2 id="sales-summary-title" className="text-label text-text-sub">
        {SALES.periodTotal(formatPeriod(params))}
      </h2>
      <Amount value={total} tone="income" className="text-display-sm lg:text-display" />
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {SALES.announceTotal(formatWon(total))}
      </p>
      <p className="num text-caption text-text-sub lg:hidden">{describeMethods(byMethod)}</p>
      <dl className="mt-2 hidden flex-col gap-2 lg:flex">
        {PAYMENT_METHODS.map((method) => (
          <div key={method} className="flex items-center justify-between gap-3">
            <dt className="text-label text-text-sub">{PAYMENT_METHOD_LABELS[method]}</dt>
            <dd>
              <Amount value={byMethod[method]} className="text-label" />
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
