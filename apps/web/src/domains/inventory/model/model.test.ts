import { describe, expect, it } from "vitest";

import { VAL } from "@chagok/contracts";

import { buildInventoryItem } from "@/shared/mocks";

import { getAdjustPreview, parseQuantityText } from "./adjust-preview";
import {
  filterInventoryItems,
  parseInventoryFilter,
  sortInventoryItems,
  summarizeInventory,
} from "./inventory-list";
import { itemFormDefaults, parseItemForm } from "./item-form";

describe("parseQuantityText", () => {
  it.each([
    ["", null],
    [".", null],
    ["2.", 2],
    ["0.5", 0.5],
    ["1.25", 1.25],
    ["1.234", null],
    ["abc", null],
  ])("%j → %j", (text, expected) => {
    expect(parseQuantityText(text)).toBe(expected);
  });
});

describe("getAdjustPreview", () => {
  it("늘리기는 더한 조정 후 수량을 centi 정수로 계산해요 (0.1 + 0.2)", () => {
    expect(getAdjustPreview({ current: 0.1, text: "0.2", direction: "increase" })).toEqual({
      valid: true,
      delta: 0.2,
      after: 0.3,
    });
  });

  it("줄이기는 음수 delta예요", () => {
    expect(getAdjustPreview({ current: 7, text: "3", direction: "decrease" })).toEqual({
      valid: true,
      delta: -3,
      after: 4,
    });
  });

  it("현재 수량과 같은 양을 줄이면 0이 되고 유효해요", () => {
    expect(getAdjustPreview({ current: 2.5, text: "2.5", direction: "decrease" })).toMatchObject({
      valid: true,
      after: 0,
    });
  });

  it("현재 수량보다 많이 줄이면 VAL.delta.insufficient", () => {
    expect(getAdjustPreview({ current: 2, text: "2.01", direction: "decrease" })).toMatchObject({
      valid: false,
      error: VAL.delta.insufficient,
    });
  });

  it.each(["", "0", "0.00", "."])("%j는 VAL.delta.required", (text) => {
    expect(getAdjustPreview({ current: 5, text, direction: "increase" })).toMatchObject({
      valid: false,
      error: VAL.delta.required,
    });
  });

  it("소수 셋째 자리는 VAL.quantity.decimals", () => {
    expect(getAdjustPreview({ current: 5, text: "1.234", direction: "increase" })).toMatchObject({
      valid: false,
      error: VAL.quantity.decimals,
    });
  });

  it("최대 수량을 넘기면 VAL.quantity.max", () => {
    expect(
      getAdjustPreview({ current: 99_999_999, text: "1", direction: "increase" }),
    ).toMatchObject({ valid: false, error: VAL.quantity.max });
  });
});

describe("재고 목록 계산", () => {
  const milk = buildInventoryItem({ id: "a", name: "우유", isLow: true });
  const beans = buildInventoryItem({ id: "b", name: "원두", isLow: false });
  const cups = buildInventoryItem({ id: "c", name: "컵", isLow: false });
  const syrup = buildInventoryItem({ id: "d", name: "바닐라 시럽", isLow: true });
  const items = [cups, milk, beans, syrup];

  it("부족 품목이 위, 그다음 이름순이에요", () => {
    expect(sortInventoryItems(items).map((i) => i.name)).toEqual([
      "바닐라 시럽",
      "우유",
      "원두",
      "컵",
    ]);
  });

  it("전체·부족 개수를 세요", () => {
    expect(summarizeInventory(items)).toEqual({ total: 4, low: 2 });
  });

  it("부족 필터는 부족 품목과 방금 조정한 품목만 보여줘요", () => {
    expect(filterInventoryItems(items, "lowStock").map((i) => i.id)).toEqual(["d", "a"]);
    expect(filterInventoryItems(items, "lowStock", new Set(["b"])).map((i) => i.id)).toEqual([
      "d",
      "a",
      "b",
    ]);
    expect(filterInventoryItems(items, "all")).toHaveLength(4);
  });

  it("URL 값은 lowStock만 부족 필터예요", () => {
    expect(parseInventoryFilter("lowStock")).toBe("lowStock");
    expect(parseInventoryFilter(null)).toBe("all");
    expect(parseInventoryFilter("weird")).toBe("all");
  });
});

describe("parseItemForm", () => {
  it("추가 폼 값을 숫자로 바꿔 검증해요", () => {
    expect(
      parseItemForm({ name: " 두유 ", unit: "L", quantity: "3.5", minQuantity: "2" }, "create"),
    ).toEqual({ ok: true, input: { name: "두유", unit: "L", quantity: 3.5, minQuantity: 2 } });
  });

  it("빈 이름·빈 수량은 필드 오류예요", () => {
    expect(parseItemForm(itemFormDefaults(), "create")).toEqual({
      ok: false,
      errors: {
        name: VAL.itemName.required,
        quantity: VAL.quantity.min,
        minQuantity: VAL.minQuantity.min,
      },
    });
  });

  it("30자 넘는 이름은 VAL.itemName.max", () => {
    const result = parseItemForm(
      { name: "가".repeat(31), unit: "ea", quantity: "1", minQuantity: "1" },
      "create",
    );
    expect(result).toEqual({ ok: false, errors: { name: VAL.itemName.max } });
  });

  it("편집은 수량을 보내지 않고, 최소 수량을 비우면 오류예요", () => {
    const item = buildInventoryItem({ name: "우유", unit: "L", quantity: 2, minQuantity: 5 });
    expect(parseItemForm(itemFormDefaults(item), "edit")).toEqual({
      ok: true,
      input: { name: "우유", unit: "L", minQuantity: 5 },
    });
    expect(parseItemForm({ ...itemFormDefaults(item), minQuantity: "" }, "edit")).toEqual({
      ok: false,
      errors: { minQuantity: VAL.minQuantity.min },
    });
  });
});
