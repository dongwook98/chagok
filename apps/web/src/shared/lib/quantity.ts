/**
 * 재고 수량 산술 (DOMAIN 4). `0.1 + 0.2` 같은 부동소수 오차를 피하려고 100배 한 정수(centi)로 계산해요.
 */

export function toCenti(quantity: number): number {
  return Math.round(quantity * 100);
}

export function fromCenti(centi: number): number {
  return centi / 100;
}

/** `a + b`를 소수 둘째 자리로 정규화해서 돌려줘요: addQuantity(0.1, 0.2) === 0.3 */
export function addQuantity(a: number, b: number): number {
  return fromCenti(toCenti(a) + toCenti(b));
}

/** 재고 부족 = `quantity < minQuantity` (같으면 부족이 아니에요) */
export function isLowQuantity(quantity: number, minQuantity: number): boolean {
  return toCenti(quantity) < toCenti(minQuantity);
}

/** 소수 둘째 자리를 넘는 입력이 없는지 (`"1.234"`는 거절) */
export function hasAtMostTwoDecimals(text: string): boolean {
  return /^\d*(\.\d{0,2})?$/.test(text);
}
