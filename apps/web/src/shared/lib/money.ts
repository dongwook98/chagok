import { MAX_WON } from "@chagok/contracts";

/** 금액 최대 자릿수 (9,999,999,999 = 10자리) */
export const MAX_WON_DIGITS = String(MAX_WON).length;

/**
 * 입력 문자열 → 정수 원. 쉼표·공백은 지우고, 빈 문자열·소수점·음수·숫자 아닌 문자·9,999,999,999 초과는 `null`이에요
 * (DOMAIN 3). 폼 상태에는 이 결과(`number`)만 넣어요.
 */
export function parseWon(text: string): number | null {
  const cleaned = text.replace(/[,\s]/g, "");
  if (!/^\d+$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isSafeInteger(value) && value <= MAX_WON ? value : null;
}

/**
 * 입력 중인 금액 문자열(숫자만)을 쉼표로 끊어 보여줘요: "1234000" → "1,234,000", "" → "".
 * 단위("원")는 붙이지 않아요 (입력창 안에서는 숫자만 보여요).
 */
export function formatWonDigits(digits: string): string {
  const trimmed = digits.replace(/^0+(?=\d)/, "");
  return trimmed.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
