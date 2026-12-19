import { z } from "zod";

import { MemoInputSchema } from "./input-fields";
import { IsoDateSchema, MAX_WON, WonSchema } from "./primitives";
import { SalesByMethodSchema } from "./sales.contract";
import { VAL } from "./validation";

/** 저장되는 값은 `closed` `reopened`뿐이고, 기록이 없는 날은 응답에서 `open`이에요 (DATA-MODEL 3.8) */
export const CLOSING_STATUSES = ["open", "closed", "reopened"] as const;
export const ClosingStatusSchema = z.enum(CLOSING_STATUSES);
export type ClosingStatus = z.infer<typeof ClosingStatusSchema>;

/**
 * 일일 마감 응답 (API-SPEC 10). 마감 전(`open`)에는 계산된 미리보기라서
 * `cashCounted`·`cashDiff`·`closedAt`이 `null`이에요. `cashDiff`는 음수일 수 있어요.
 */
export const ClosingSchema = z.object({
  date: IsoDateSchema,
  status: ClosingStatusSchema,
  salesByMethod: SalesByMethodSchema,
  expenseTotal: WonSchema,
  startingCash: WonSchema,
  cashExpected: WonSchema,
  cashCounted: WonSchema.nullable(),
  cashDiff: z.number().int().nullable(),
  memo: z.string().max(200, { error: "메모는 200자까지 입력할 수 있어요" }).nullable(),
  closedAt: z.iso.datetime().nullable(),
  reopenedAt: z.iso.datetime().nullable(),
});
export type Closing = z.infer<typeof ClosingSchema>;

/** 시작 시재 입력: 0 이상 정수, ≤ 9,999,999,999 (CLOSING 6) */
export const StartingCashInputSchema = z
  .number({ error: VAL.startingCash.min })
  .int({ error: VAL.startingCash.min })
  .min(0, { error: VAL.startingCash.min })
  .max(MAX_WON, { error: VAL.sale.amount.max });

/**
 * 실제 현금 입력: 필수, 0 이상 정수. 폼은 아직 세지 않은 상태를 `null`로 두고, `null`이면 `VAL.cashCounted.required`예요
 * (입력 타입은 `number | null`, 검증을 통과한 값은 `number`).
 */
export const CashCountedInputSchema = z
  .number({ error: VAL.cashCounted.required })
  .nullable()
  .pipe(
    z
      .number({ error: VAL.cashCounted.required })
      .int({ error: VAL.cashCounted.min })
      .min(0, { error: VAL.cashCounted.min })
      .max(MAX_WON, { error: VAL.sale.amount.max }),
  );

/**
 * `POST /closings/:date` (API-SPEC 10). 예상 현금·차액은 보내지 않고 서버가 같은 규칙으로 계산해요
 * (`cashExpected = startingCash + 현금 매출`, `cashDiff = cashCounted − cashExpected`).
 */
export const CloseDayInputSchema = z.object({
  startingCash: StartingCashInputSchema,
  cashCounted: CashCountedInputSchema,
  memo: MemoInputSchema,
});
/** 마감 폼 값 (`cashCounted`는 아직 안 셌으면 `null`) */
export type CloseDayFormInput = z.input<typeof CloseDayInputSchema>;
/** 검증을 통과한 요청 본문 */
export type CloseDayInput = z.output<typeof CloseDayInputSchema>;
