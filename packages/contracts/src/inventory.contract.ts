import { z } from "zod";

export const INVENTORY_UNITS = ["ea", "kg", "L"] as const;
export const InventoryUnitSchema = z.enum(INVENTORY_UNITS);
export type InventoryUnit = z.infer<typeof InventoryUnitSchema>;

export const INVENTORY_UNIT_LABELS: Record<InventoryUnit, string> = {
  ea: "개",
  kg: "kg",
  L: "L",
};

/**
 * 재고 수량: 0 이상, 소수 둘째 자리까지 (decimal(10,2)).
 * `multipleOf(0.01)`은 zod 4가 부동소수 오차를 보정해서 `1.15`도 통과시키고 `1.234`는 거절해요.
 * 계산 결과는 저장 전에 `fromCenti(toCenti(x))`로 정규화해야 해요 (docs/conventions/DOMAIN.md 4).
 */
export const QuantitySchema = z
  .number()
  .min(0, { error: "수량은 0 이상이어야 해요" })
  .max(99_999_999.99, { error: "수량이 너무 커요" })
  .multipleOf(0.01, { error: "수량은 소수 둘째 자리까지 입력할 수 있어요" });

/** 재고 품목 (DATA-MODEL 3.6). `isLow` = `quantity < minQuantity` (파생, 응답에는 포함) */
export const InventoryItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, { error: "품목 이름을 입력해 주세요" }).max(30, {
    error: "품목 이름은 30자까지 입력할 수 있어요",
  }),
  unit: InventoryUnitSchema,
  quantity: QuantitySchema,
  minQuantity: QuantitySchema,
  isLow: z.boolean(),
  updatedAt: z.iso.datetime(),
});
export type InventoryItem = z.infer<typeof InventoryItemSchema>;

/** 재고 조정 기록 (DATA-MODEL 3.7). `delta`는 0이 아닌 +/- 증감량 */
export const StockAdjustmentSchema = z.object({
  id: z.string().min(1),
  itemId: z.string().min(1),
  delta: z
    .number()
    .multipleOf(0.01, { error: "수량은 소수 둘째 자리까지 입력할 수 있어요" })
    .refine((value) => value !== 0, { error: "0이 아닌 수량을 입력해 주세요" }),
  quantityAfter: QuantitySchema,
  createdAt: z.iso.datetime(),
});
export type StockAdjustment = z.infer<typeof StockAdjustmentSchema>;
