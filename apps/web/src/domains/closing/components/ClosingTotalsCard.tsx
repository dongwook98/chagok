import { Banknote, Bike, CreditCard, Landmark } from "lucide-react";
import type { ReactNode } from "react";

import type { Closing, PaymentMethod } from "@chagok/contracts";
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from "@chagok/contracts";

import { CLOSING, EMPTY, LABEL } from "@/shared/config";
import { Amount, Card, ListItem } from "@/shared/ui";

const METHOD_ICONS: Record<PaymentMethod, ReactNode> = {
  card: <CreditCard className="size-5" aria-hidden="true" />,
  cash: <Banknote className="size-5" aria-hidden="true" />,
  transfer: <Landmark className="size-5" aria-hidden="true" />,
  delivery: <Bike className="size-5" aria-hidden="true" />,
};

type ClosingTotalsCardProps = {
  closing: Closing;
  /** "오늘" 또는 "12월 17일" */
  dayLabel: string;
  className?: string;
};

/** 카드 1 "오늘 합계" (FR-CLOSE-01): 결제수단별 매출 4행 + 매출 합계 + 지출 합계. 기록이 없으면 인라인 안내 */
export function ClosingTotalsCard({ closing, dayLabel, className }: ClosingTotalsCardProps) {
  const { salesByMethod, expenseTotal } = closing;
  const salesTotal = PAYMENT_METHODS.reduce((sum, method) => sum + salesByMethod[method], 0);
  const noRecords = salesTotal === 0 && expenseTotal === 0;
  const titleId = `closing-totals-${closing.date}`;
  return (
    <Card as="section" aria-labelledby={titleId} className={className}>
      <h2 id={titleId} className="text-title-3 text-text">
        {CLOSING.totalsTitle(dayLabel)}
      </h2>
      {noRecords ? (
        <div className="mt-3 rounded-control bg-surface-sunken px-4 py-3">
          <p className="text-label text-text">
            {dayLabel === LABEL.today
              ? EMPTY.closingNoRecords.title
              : CLOSING.noRecordsOn(dayLabel)}
          </p>
          <p className="text-caption text-text-sub">{EMPTY.closingNoRecords.description}</p>
        </div>
      ) : null}
      <ul className="mt-2">
        {PAYMENT_METHODS.map((method) => (
          <ListItem
            key={method}
            icon={METHOD_ICONS[method]}
            iconTone={method === "cash" ? "primary" : "neutral"}
            title={PAYMENT_METHOD_LABELS[method]}
            trailing={<Amount value={salesByMethod[method]} className="text-body-strong" />}
          />
        ))}
      </ul>
      <dl className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-body-strong text-text">{CLOSING.salesTotal}</dt>
          <dd>
            <Amount value={salesTotal} className="text-title-2" />
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-label text-text-sub">{CLOSING.expenseTotal}</dt>
          <dd>
            <Amount value={expenseTotal} tone="expense" className="text-body-strong" />
          </dd>
        </div>
      </dl>
    </Card>
  );
}
