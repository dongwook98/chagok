import { ChevronRight, TrendingUp } from "lucide-react";
import { Fragment } from "react";

import type { SalesEntry } from "@chagok/contracts";

import { SALES } from "@/shared/config";
import { formatMonthDay, formatWon } from "@/shared/lib";
import { Amount } from "@/shared/ui";

import { describeMethods, formatSaleTime, listMethods } from "../model/sales-list";

type SaleRowProps = {
  sale: SalesEntry;
  onSelect: () => void;
};

/**
 * 매출 한 건 (SALES 2 "매출 행"): `TrendingUp` / 합계 `Amount` / 0이 아닌 결제수단 + 메모 / 시각 · `ChevronRight`.
 * `ListItem`과 같은 모양이지만 제목이 `Amount`(tabular-nums)라서 직접 그려요. 누르면 수정 시트.
 */
export function SaleRow({ sale, onSelect }: SaleRowProps) {
  const methods = listMethods(sale);
  return (
    <li className="border-b border-border last:border-b-0">
      <button
        type="button"
        onClick={onSelect}
        aria-label={SALES.rowLabel(
          formatMonthDay(sale.businessDate),
          formatWon(sale.total),
          describeMethods(sale, " "),
        )}
        className="duration-fast -mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center gap-3 rounded-control px-2 py-2 text-left transition-colors hover:bg-surface-sunken"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-tint text-primary">
          <TrendingUp className="size-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <Amount value={sale.total} className="block text-body-strong" />
          {/* 좁은 화면에서도 금액이 잘리지 않게 결제수단 단위로 줄바꿈하고, 메모만 말줄임해요 (SALES 2 "매출 행") */}
          <span className="num block text-label text-text-sub">
            {methods.map((method, index) => (
              <Fragment key={method}>
                {/* 점 앞은 줄바꿈 안 되는 공백이라 다음 줄이 "·"로 시작하지 않아요 */}
                {index > 0 ? "\u00a0· " : null}
                <span className="whitespace-nowrap">{method}</span>
              </Fragment>
            ))}
          </span>
          {sale.memo ? (
            <span className="block truncate text-label text-text-sub">{sale.memo}</span>
          ) : null}
        </span>
        <span className="shrink-0 text-caption text-text-sub">
          {formatSaleTime(sale.createdAt)}
        </span>
        <ChevronRight className="size-5 shrink-0 text-text-sub" aria-hidden="true" />
      </button>
    </li>
  );
}
