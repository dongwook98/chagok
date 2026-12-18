import { z } from "zod";

import {
  BusinessDateInputSchema,
  checkDateRange,
  MemoInputSchema,
  SaleAmountInputSchema,
} from "./input-fields";
import { IsoDateSchema, WonSchema } from "./primitives";
import { VAL } from "./validation";

/** 결제수단별 금액. 매출 하루 합계·마감 스냅샷·대시보드가 같이 써요 */
export const SalesByMethodSchema = z.object({
  card: WonSchema,
  cash: WonSchema,
  transfer: WonSchema,
  delivery: WonSchema,
});
export type SalesByMethod = z.infer<typeof SalesByMethodSchema>;

/** 매출 한 건 (DATA-MODEL 3.3). 하루에 여러 건 가능. `total`은 네 금액의 합(파생, 응답에는 포함) */
export const SalesEntrySchema = SalesByMethodSchema.extend({
  id: z.string().min(1),
  businessDate: IsoDateSchema,
  total: WonSchema,
  memo: z.string().max(200, { error: "메모는 200자까지 입력할 수 있어요" }).nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type SalesEntry = z.infer<typeof SalesEntrySchema>;

/** 네 금액 중 하나 이상이 0보다 큰지 (DATA-MODEL 3.3) */
export function hasPositiveSale(
  amounts: Pick<SalesByMethod, "card" | "cash" | "transfer" | "delivery">,
) {
  return amounts.card > 0 || amounts.cash > 0 || amounts.transfer > 0 || amounts.delivery > 0;
}

/**
 * `POST /sales` (API-SPEC 6). 하나 이상의 금액이 0보다 커야 하고, 위반은 `path: ["total"]`로 내려가요
 * (폼은 합계 아래에 보여줘요). 미래 날짜 금지는 UI 규칙이라 여기서 검사하지 않아요 (VAL.date.future).
 */
export const CreateSalesEntryInputSchema = z
  .object({
    businessDate: BusinessDateInputSchema,
    card: SaleAmountInputSchema,
    cash: SaleAmountInputSchema,
    transfer: SaleAmountInputSchema,
    delivery: SaleAmountInputSchema,
    memo: MemoInputSchema,
  })
  .superRefine((value, ctx) => {
    if (!hasPositiveSale(value))
      ctx.addIssue({ code: "custom", path: ["total"], message: VAL.sale.anyPositive });
  });
export type CreateSalesEntryInput = z.input<typeof CreateSalesEntryInputSchema>;

/**
 * `PATCH /sales/:id`. 보낸 필드만 바꿔요 (`memo: null`은 메모 지우기).
 * 네 금액을 모두 보내면 그 값끼리도 "하나 이상 > 0"을 검사하고, 일부만 보내면 서버가 기존 값과 합쳐서 다시 검사해요.
 */
export const UpdateSalesEntryInputSchema = z
  .object({
    businessDate: BusinessDateInputSchema.optional(),
    card: SaleAmountInputSchema.optional(),
    cash: SaleAmountInputSchema.optional(),
    transfer: SaleAmountInputSchema.optional(),
    delivery: SaleAmountInputSchema.optional(),
    memo: MemoInputSchema,
  })
  .superRefine((value, ctx) => {
    if (Object.values(value).every((field) => field === undefined)) {
      ctx.addIssue({ code: "custom", path: [], message: VAL.update.empty });
      return;
    }
    const { card, cash, transfer, delivery } = value;
    if (
      card !== undefined &&
      cash !== undefined &&
      transfer !== undefined &&
      delivery !== undefined &&
      !hasPositiveSale({ card, cash, transfer, delivery })
    )
      ctx.addIssue({ code: "custom", path: ["total"], message: VAL.sale.anyPositive });
  });
export type UpdateSalesEntryInput = z.input<typeof UpdateSalesEntryInputSchema>;

/** `GET /sales?from&to` 쿼리. 기간은 양 끝 포함 92일까지 */
export const SalesListParamsSchema = checkDateRange(
  z.object({ from: BusinessDateInputSchema, to: BusinessDateInputSchema }),
);
export type SalesListParams = z.output<typeof SalesListParamsSchema>;

/** `GET /sales` 응답, 최신순 */
export const SalesListSchema = z.object({ items: z.array(SalesEntrySchema) });
export type SalesList = z.infer<typeof SalesListSchema>;

/** `GET /sales/summary?date=` 쿼리. 웹은 항상 `date`를 보내요 (생략하면 서버 오늘) */
export const SalesSummaryQuerySchema = z.object({ date: BusinessDateInputSchema.optional() });
export type SalesSummaryQuery = z.output<typeof SalesSummaryQuerySchema>;

/** `GET /sales/summary` 응답: 하루 합계와 결제수단별 합계 (서버 계산값) */
export const SalesSummarySchema = z.object({
  date: IsoDateSchema,
  total: WonSchema,
  salesByMethod: SalesByMethodSchema,
});
export type SalesSummary = z.infer<typeof SalesSummarySchema>;
