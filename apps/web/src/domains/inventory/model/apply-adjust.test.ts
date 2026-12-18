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

describe("applyStockAdjustment (최대 수량·부족 목록)", () => {
  it("결과가 최대 수량을 넘으면 같은 참조를 돌려줘요", () => {
    const full = {
      items: [buildInventoryItem({ id: "i_9", quantity: 99_999_999, minQuantity: 0 })],
    };
    expect(applyStockAdjustment(full, { itemId: "i_9", delta: 5 })).toBe(full);
  });

  it("lowOnly면 더 이상 부족하지 않은 품목을 빼고, 새로 부족해진 품목은 넣지 않아요", () => {
    const low = { items: [beans] };
    expect(applyStockAdjustment(low, { itemId: "i_2", delta: 5, lowOnly: true }).items).toEqual([]);
    expect(
      applyStockAdjustment(low, { itemId: "i_2", delta: 1, lowOnly: true }).items,
    ).toHaveLength(1);
    expect(
      applyStockAdjustment(low, { itemId: "i_2", delta: 1, lowOnly: true }).items[0]?.quantity,
    ).toBe(2);
  });
});
