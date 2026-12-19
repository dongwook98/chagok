import type {
  CreateSalesEntryInput,
  SalesByMethod,
  SalesEntry,
  UpdateSalesEntryInput,
} from "@chagok/contracts";
import { hasPositiveSale, VAL } from "@chagok/contracts";

import { type DomainResult, fieldError, ok } from "../result";
import { normalizeMemo } from "./common";

/** 한 건의 합계 = 네 결제수단 금액의 합 */
export function saleTotal({ card, cash, transfer, delivery }: SalesByMethod): number {
  return card + cash + transfer + delivery;
}

/** 새 매출 한 건. 금액이 모두 0이면 `VALIDATION_ERROR` (`total`). `id`는 저장소가 정해서 넘겨요 */
export function newSalesEntry(
  input: CreateSalesEntryInput,
  id: string,
  now: Date,
): DomainResult<SalesEntry> {
  if (!hasPositiveSale(input)) return fieldError("total", VAL.sale.anyPositive);
  const at = now.toISOString();
  return ok({
    id,
    businessDate: input.businessDate,
    card: input.card,
    cash: input.cash,
    transfer: input.transfer,
    delivery: input.delivery,
    total: saleTotal(input),
    memo: normalizeMemo(input.memo),
    createdAt: at,
    updatedAt: at,
  });
}

/** 보낸 필드만 바꿔요. 결과 금액이 모두 0이면 `VALIDATION_ERROR` (`total`) */
export function applySalesUpdate(
  current: SalesEntry,
  input: UpdateSalesEntryInput,
  now: Date,
): DomainResult<SalesEntry> {
  const amounts: SalesByMethod = {
    card: input.card ?? current.card,
    cash: input.cash ?? current.cash,
    transfer: input.transfer ?? current.transfer,
    delivery: input.delivery ?? current.delivery,
  };
  if (!hasPositiveSale(amounts)) return fieldError("total", VAL.sale.anyPositive);
  return ok({
    ...current,
    ...amounts,
    businessDate: input.businessDate ?? current.businessDate,
    total: saleTotal(amounts),
    memo: input.memo === undefined ? current.memo : normalizeMemo(input.memo),
    updatedAt: now.toISOString(),
  });
}
