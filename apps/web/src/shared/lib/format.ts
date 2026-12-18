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
