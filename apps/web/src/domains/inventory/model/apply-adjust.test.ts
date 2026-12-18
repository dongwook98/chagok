import { describe, expect, it } from "vitest";

import { buildInventoryItem } from "@/shared/mocks";

import { applyStockAdjustment } from "./apply-adjust";

const milk = buildInventoryItem({ id: "i_1", quantity: 6, minQuantity: 5, isLow: false });
const beans = buildInventoryItem({ id: "i_2", quantity: 1, minQuantity: 4, isLow: true });
const list = { items: [milk, beans] };

describe("applyStockAdjustment", () => {
  it("대상 품목의 수량과 재고 부족 여부만 바꿔요", () => {
    const next = applyStockAdjustment(list, { itemId: "i_1", delta: -2 });
    expect(next.items[0]).toMatchObject({ quantity: 4, isLow: true });
    expect(next.items[1]).toBe(beans);
  });

  it("최소 수량과 같으면 부족이 아니에요", () => {
    expect(applyStockAdjustment(list, { itemId: "i_1", delta: -1 }).items[0]).toMatchObject({
      quantity: 5,
      isLow: false,
    });
  });

  it("소수 조정도 정확해요 (0.1 + 0.2)", () => {
    const small = { items: [buildInventoryItem({ id: "i_3", quantity: 0.1, minQuantity: 0 })] };
    expect(applyStockAdjustment(small, { itemId: "i_3", delta: 0.2 }).items[0]?.quantity).toBe(0.3);
  });

  it("0 미만이 되거나 대상이 없으면 같은 참조를 돌려줘요", () => {
    expect(applyStockAdjustment(list, { itemId: "i_2", delta: -1.01 })).toBe(list);
    expect(applyStockAdjustment(list, { itemId: "nope", delta: 1 })).toBe(list);
  });
});
