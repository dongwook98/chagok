import { MAX_QUANTITY, MAX_WON } from "@chagok/contracts";

import { MAX_WON_DIGITS } from "./money";

/** `NumberKeypad`가 내보내는 입력 동작 */
export type KeypadAction =
  | { type: "digit"; digit: string }
  | { type: "doubleZero" }
  | { type: "dot" }
  | { type: "backspace" }
  | { type: "clear" };

export type KeypadVariant = "money" | "decimal";

/** 물리 키보드 키 → 키패드 동작 (숫자·Backspace는 화면 키패드와 똑같이 동작해요, QUICK-ENTRY 6) */
export function keypadActionFromKey(key: string, variant: KeypadVariant): KeypadAction | null {
  if (/^\d$/.test(key)) return { type: "digit", digit: key };
  if (key === "Backspace") return { type: "backspace" };
  if (key === "." && variant === "decimal") return { type: "dot" };
  return null;
}

/**
 * 입력 중인 문자열(숫자와 소수점만)에 키 하나를 반영해요. 넘치는 입력은 조용히 무시해요 (INPUT-UX 2).
 * - money: 정수 자릿수 최대 10자리 (9,999,999,999), "00"은 0 두 개
 * - decimal: 소수점은 한 번, 소수 둘째 자리까지, 정수부는 8자리까지 (`MAX_QUANTITY`)
 */
export function applyKeypadText(
  text: string,
  action: KeypadAction,
  variant: KeypadVariant,
): string {
  if (action.type === "backspace") return text.slice(0, -1);
  if (action.type === "clear") return "";
  if (action.type === "dot") {
    if (variant !== "decimal" || text.includes(".")) return text;
    return `${text === "" ? "0" : text}.`;
  }
  const add = action.type === "doubleZero" ? "00" : action.digit;
  const next = text === "0" && !text.includes(".") ? add.replace(/^0+/, "") || "0" : text + add;
  if (variant === "money") {
    const digits = next.replace(/^0+(?=\d)/, "");
    return digits.length > MAX_WON_DIGITS ? text : digits;
  }
  const [intPart = "", fraction] = next.split(".");
  if (fraction !== undefined && fraction.length > 2) return text;
  if (intPart.length > String(Math.floor(MAX_QUANTITY)).length) return text;
  return next;
}

/** 금액(원, 정수)에 키 하나를 반영한 새 금액. 0이면 빈 입력으로 봐서 "5"를 누르면 5예요 */
export function applyKeypadWon(value: number, action: KeypadAction): number {
  const text = value === 0 ? "" : String(value);
  const next = Number(applyKeypadText(text, action, "money") || "0");
  return Math.min(next, MAX_WON);
}
