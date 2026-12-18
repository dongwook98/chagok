import { describe, expect, it } from "vitest";

import { applyKeypadText, applyKeypadWon, type KeypadAction, keypadActionFromKey } from "./keypad";

const digit = (d: string): KeypadAction => ({ type: "digit", digit: d });
const type = (text: string, keys: string[], variant: "money" | "decimal" = "money") =>
  keys.reduce(
    (acc, key) =>
      applyKeypadText(
        acc,
        key === "00"
          ? { type: "doubleZero" }
          : key === "."
            ? { type: "dot" }
            : key === "<"
              ? { type: "backspace" }
              : digit(key),
        variant,
      ),
    text,
  );

describe("applyKeypadText (money)", () => {
  it("숫자를 덧붙이고 00은 0 두 개예요", () => {
    expect(type("", ["1", "2", "00"])).toBe("1200");
  });
  it("앞자리 0은 지워요", () => {
    expect(type("", ["0", "5"])).toBe("5");
    expect(type("", ["00", "7"])).toBe("7");
  });
  it("백스페이스로 한 자리씩 지워요", () => {
    expect(type("1200", ["<", "<"])).toBe("12");
    expect(type("", ["<"])).toBe("");
  });
  it("10자리를 넘는 입력은 조용히 무시해요", () => {
    expect(type("999999999", ["9"])).toBe("9999999999");
    expect(type("9999999999", ["1"])).toBe("9999999999");
    expect(type("99999999", ["00"])).toBe("9999999900");
    expect(type("999999999", ["00"])).toBe("999999999");
  });
  it("소수점은 무시해요", () => {
    expect(type("12", ["."])).toBe("12");
  });
});

describe("applyKeypadText (decimal)", () => {
  it("소수점은 한 번, 둘째 자리까지예요", () => {
    expect(type("", ["1", ".", "2", "5"], "decimal")).toBe("1.25");
    expect(type("1.25", ["3"], "decimal")).toBe("1.25");
    expect(type("1.2", [".", "3"], "decimal")).toBe("1.23");
  });
  it("빈 입력에서 .을 누르면 0.이에요", () => {
    expect(type("", ["."], "decimal")).toBe("0.");
    expect(type("0.", ["5"], "decimal")).toBe("0.5");
  });
  it("0 다음 숫자는 앞자리 0을 지워요", () => {
    expect(type("0", ["7"], "decimal")).toBe("7");
  });
});

describe("applyKeypadWon", () => {
  it("금액 숫자에 키를 반영해요", () => {
    expect(applyKeypadWon(0, digit("5"))).toBe(5);
    expect(applyKeypadWon(12, digit("3"))).toBe(123);
    expect(applyKeypadWon(12, { type: "doubleZero" })).toBe(1200);
    expect(applyKeypadWon(123, { type: "backspace" })).toBe(12);
    expect(applyKeypadWon(5, { type: "backspace" })).toBe(0);
    expect(applyKeypadWon(9_999_999_999, digit("1"))).toBe(9_999_999_999);
    expect(applyKeypadWon(500, { type: "clear" })).toBe(0);
  });
});

describe("keypadActionFromKey", () => {
  it("숫자·Backspace를 동작으로 바꾸고, 소수점은 decimal에서만이에요", () => {
    expect(keypadActionFromKey("7", "money")).toEqual(digit("7"));
    expect(keypadActionFromKey("Backspace", "money")).toEqual({ type: "backspace" });
    expect(keypadActionFromKey(".", "money")).toBeNull();
    expect(keypadActionFromKey(".", "decimal")).toEqual({ type: "dot" });
    expect(keypadActionFromKey("a", "money")).toBeNull();
    expect(keypadActionFromKey("Enter", "money")).toBeNull();
  });
});
