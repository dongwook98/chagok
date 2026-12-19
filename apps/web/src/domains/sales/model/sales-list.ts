import type { IsoDate, PaymentMethod, SalesByMethod, SalesEntry } from "@chagok/contracts";
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from "@chagok/contracts";

import { formatWon } from "@/shared/lib";

export type SalesDayGroup = { date: IsoDate; total: number; items: SalesEntry[] };

/**
 * 목록을 날짜별로 묶어요. 최신 날짜가 위, 같은 날은 입력 시각 역순 (SALES 2).
 * 날짜별 합계는 각 건의 서버 `total`을 더한 값이에요 (SALES 2 "목록 items에서 렌더 중 계산").
 */
export function groupSalesByDate(items: readonly SalesEntry[]): SalesDayGroup[] {
  const sorted = [...items].sort((a, b) =>
    a.businessDate === b.businessDate
      ? b.createdAt.localeCompare(a.createdAt)
      : b.businessDate.localeCompare(a.businessDate),
  );
  const groups: SalesDayGroup[] = [];
  for (const sale of sorted) {
    const last = groups[groups.length - 1];
    if (last && last.date === sale.businessDate) {
      last.items.push(sale);
      last.total += sale.total;
    } else groups.push({ date: sale.businessDate, total: sale.total, items: [sale] });
  }
  return groups;
}

/** 기간 합계와 결제수단별 합계 (합계 카드) */
export function sumSales(items: readonly SalesEntry[]): { total: number; byMethod: SalesByMethod } {
  const byMethod: SalesByMethod = { card: 0, cash: 0, transfer: 0, delivery: 0 };
  let total = 0;
  for (const sale of items) {
    total += sale.total;
    for (const method of PAYMENT_METHODS) byMethod[method] += sale[method];
  }
  return { total, byMethod };
}

/** 0이 아닌 결제수단만 ["카드 120,000원", "현금 30,000원"] */
export function listMethods(amounts: SalesByMethod): string[] {
  return PAYMENT_METHODS.filter((method: PaymentMethod) => amounts[method] > 0).map(
    (method) => `${PAYMENT_METHOD_LABELS[method]} ${formatWon(amounts[method])}`,
  );
}

/** 0이 아닌 결제수단만 "카드 120,000원 · 현금 30,000원" (separator로 이어요) */
export function describeMethods(amounts: SalesByMethod, separator = " · "): string {
  return listMethods(amounts).join(separator);
}

const KST_CLOCK = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** 입력 시각 "오후 12:03" (KST) */
export function formatSaleTime(isoTimestamp: string): string {
  return KST_CLOCK.format(new Date(isoTimestamp));
}
