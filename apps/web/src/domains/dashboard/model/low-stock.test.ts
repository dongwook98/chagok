import { describe, expect, it } from "vitest";

import { type LowStockItem, sortLowStock } from "./low-stock";

function item(name: string, quantity: number, minQuantity: number): LowStockItem {
  return { id: name, name, unit: "ea", quantity, minQuantity };
}

describe("sortLowStock", () => {
  it("부족 비율이 낮은 순이에요 (절대 수량이 아니라 비율)", () => {
    const sorted = sortLowStock([item("우유", 2, 5), item("원두", 0.5, 2), item("컵", 90, 100)]);
    expect(sorted.map((i) => i.name)).toEqual(["원두", "우유", "컵"]);
  });
  it("비율이 같으면 이름순이에요", () => {
    const sorted = sortLowStock([item("컵", 1, 2), item("뚜껑", 2, 4)]);
    expect(sorted.map((i) => i.name)).toEqual(["뚜껑", "컵"]);
  });
  it("0개인 품목이 먼저예요", () => {
    const sorted = sortLowStock([item("우유", 2, 5), item("시럽", 0, 3)]);
    expect(sorted[0]?.name).toBe("시럽");
  });
  it("원본 배열을 바꾸지 않아요", () => {
    const input = [item("우유", 2, 5), item("시럽", 0, 3)];
    sortLowStock(input);
    expect(input.map((i) => i.name)).toEqual(["우유", "시럽"]);
  });
});
