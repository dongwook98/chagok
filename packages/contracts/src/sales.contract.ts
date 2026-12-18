import { z } from "zod";

import { IsoDateSchema, WonSchema } from "./primitives";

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
