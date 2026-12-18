const nf = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 0 });

/** 482000 → "482,000원", -12000 → "-12,000원" */
export function formatWon(n: number): string {
  const rounded = Math.round(n);
  const v = Object.is(rounded, -0) ? 0 : rounded;
  return `${v < 0 ? "-" : ""}${nf.format(Math.abs(v))}원`;
}

/** 52000 → "+52,000원", -3000 → "-3,000원", 0 → "0원" */
export function formatSignedWon(n: number): string {
  const rounded = Math.round(n);
  return rounded > 0 ? `+${formatWon(rounded)}` : formatWon(rounded);
}

/**
 * 차트 축·값 라벨용 금액 (UX-WRITING 2). 1만 이상은 만 단위로 반올림해요: 482000 → "48만".
 * 1만 미만은 그대로 `formatWon`이에요 ("5,000원", "0원"). 툴팁에는 전체 금액(`formatWon`)을 써요.
 */
export function formatManWon(n: number): string {
  if (Math.abs(n) < 10_000) return formatWon(n);
  return `${n < 0 ? "-" : ""}${nf.format(Math.round(Math.abs(n) / 10_000))}만`;
}

const quantityFormat = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 });

/** 수량 + 단위 라벨, 소수는 필요한 자리까지만 (UX-WRITING 2): (1.5, "kg") → "1.5kg", (2, "개") → "2개" */
export function formatQuantity(quantity: number, unitLabel: string): string {
  return `${quantityFormat.format(quantity)}${unitLabel}`;
}
