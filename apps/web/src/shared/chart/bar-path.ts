/** 막대 모서리 반지름(px). COMPONENT-GUIDE 차트 규칙: 상단 6px 이하 */
export const BAR_RADIUS = 6;

/**
 * 위쪽 모서리만 둥근 막대의 SVG path. 높이가 0 이하면 빈 문자열이에요 (0원인 날은 기준선만 보여요).
 * 반지름은 막대 폭·높이의 절반을 넘지 않아요.
 */
export function barPath(x: number, y: number, width: number, height: number): string {
  if (width <= 0 || height <= 0) return "";
  const r = Math.min(BAR_RADIUS, width / 2, height);
  return [
    `M${x},${y + height}`,
    `L${x},${y + r}`,
    `A${r},${r} 0 0 1 ${x + r},${y}`,
    `L${x + width - r},${y}`,
    `A${r},${r} 0 0 1 ${x + width},${y + r}`,
    `L${x + width},${y + height}`,
    "Z",
  ].join(" ");
}
