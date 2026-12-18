import { CMP } from "@/shared/config";
import { formatWon } from "@/shared/lib";

/** DASHBOARD 4의 규칙 이름 (`CMP.*` 키) */
export type SalesComparisonRule = "none" | "noToday" | "noYesterday" | "more" | "less" | "equal";

export type SalesComparison = { rule: SalesComparisonRule; message: string };

/**
 * S1의 어제 비교 문구. 어제 매출 = 오늘 − `salesDiff`이고, 위에서부터 처음 맞는 규칙을 써요.
 * 금액은 절댓값이에요 (부호는 아이콘·문구가 대신해요).
 */
export function getSalesComparison(todaySales: number, salesDiff: number): SalesComparison {
  const yesterday = todaySales - salesDiff;
  if (todaySales === 0 && yesterday === 0) return { rule: "none", message: CMP.none };
  if (todaySales === 0) return { rule: "noToday", message: CMP.noToday(formatWon(yesterday)) };
  if (yesterday === 0) return { rule: "noYesterday", message: CMP.noYesterday };
  if (salesDiff > 0) return { rule: "more", message: CMP.more(formatWon(salesDiff)) };
  if (salesDiff < 0) return { rule: "less", message: CMP.less(formatWon(Math.abs(salesDiff))) };
  return { rule: "equal", message: CMP.equal };
}
