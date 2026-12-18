import { z } from "zod";

import { IsoDateSchema, MAX_WON } from "./primitives";
import { VAL } from "./validation";

/** 입력용 영업일. 비었거나 문자열이 아니면 `VAL.date.required`, 형식·달력은 `IsoDateSchema`가 판정해요 */
export const BusinessDateInputSchema = z
  .string({ error: VAL.date.required })
  .min(1, { error: VAL.date.required })
  .pipe(IsoDateSchema);

/** 메모: 선택, ≤ 200자. 비우면 `null`/생략/빈 문자열 모두 "메모 없음"이에요 (서버가 `null`로 저장) */
export const MemoInputSchema = z.string().max(200, { error: VAL.memo.max }).nullish();

/** 매출 결제수단 금액: 0 이상 정수, ≤ 9,999,999,999 */
export const SaleAmountInputSchema = z
  .number({ error: VAL.sale.amount.min })
  .int({ error: VAL.sale.amount.min })
  .min(0, { error: VAL.sale.amount.min })
  .max(MAX_WON, { error: VAL.sale.amount.max });

/** 지출 금액: 0보다 큰 정수, ≤ 9,999,999,999 */
export const ExpenseAmountInputSchema = z
  .number({ error: VAL.expense.amount.positive })
  .int({ error: VAL.expense.amount.positive })
  .min(1, { error: VAL.expense.amount.positive })
  .max(MAX_WON, { error: VAL.sale.amount.max });

/** 재고 수량 상한 (decimal(10,2)) */
export const MAX_QUANTITY = 99_999_999.99;

/** 재고 수량 입력: 0 이상, 소수 둘째 자리까지. `minMessage`는 필드별 `VAL.*.min` */
export function quantityInput(minMessage: string) {
  return z
    .number({ error: minMessage })
    .min(0, { error: minMessage })
    .max(MAX_QUANTITY, { error: VAL.quantity.max })
    .multipleOf(0.01, { error: VAL.quantity.decimals });
}

const MS_PER_DAY = 86_400_000;

/** 두 영업일 사이의 일수 (같은 날 = 0). 입력은 `IsoDateSchema`를 통과한 값이에요 */
export function daysBetween(from: string, to: string): number {
  const [fy = 0, fm = 1, fd = 1] = from.split("-").map(Number);
  const [ty = 0, tm = 1, td = 1] = to.split("-").map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / MS_PER_DAY);
}

/** 조회 기간 최대 길이 (양 끝 포함, API-SPEC 1) */
export const MAX_RANGE_DAYS = 92;

/**
 * `from ≤ to`, 양 끝 포함 92일 이하. 객체 스키마에 붙여서 써요
 * (zod 4는 refine이 붙은 객체를 `extend`할 수 없어서 확장을 끝낸 뒤에 적용해요).
 */
export function checkDateRange<T extends z.ZodType<{ from: string; to: string }>>(schema: T) {
  return schema.superRefine((value, ctx) => {
    const span = daysBetween(value.from, value.to);
    if (span < 0) ctx.addIssue({ code: "custom", path: ["to"], message: VAL.range.order });
    else if (span + 1 > MAX_RANGE_DAYS)
      ctx.addIssue({ code: "custom", path: ["to"], message: VAL.range.max });
  });
}
