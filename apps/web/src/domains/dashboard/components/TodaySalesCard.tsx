import { type LucideIcon, Minus, TrendingDown, TrendingUp } from "lucide-react";

import type { Dashboard } from "@chagok/contracts";

import { cn } from "@/shared/lib";
import { Amount, Card } from "@/shared/ui";

import { useDashboard } from "../hooks/use-dashboard";
import { getSalesComparison, type SalesComparisonRule } from "../model/sales-comparison";

/** DASHBOARD 4 표의 아이콘·색. 줄어든 날도 지출처럼 부정 색을 쓰지 않아요 */
const COMPARISON_STYLE: Record<SalesComparisonRule, { icon?: LucideIcon; className: string }> = {
  none: { className: "text-text-sub" },
  noToday: { className: "text-text-sub" },
  noYesterday: { icon: Minus, className: "text-text-sub" },
  more: { icon: TrendingUp, className: "text-primary" },
  less: { icon: TrendingDown, className: "text-text-sub" },
  equal: { icon: Minus, className: "text-text-sub" },
};

const selectSales = (d: Dashboard) => ({
  sales: d.today.sales,
  salesDiff: d.compareYesterday.salesDiff,
});

/** S1 오늘 매출: 이 화면의 핵심 숫자 */
export function TodaySalesCard({ className }: { className?: string }) {
  const { data } = useDashboard(selectSales);
  const comparison = getSalesComparison(data.sales, data.salesDiff);
  const { icon: Icon, className: tone } = COMPARISON_STYLE[comparison.rule];
  return (
    <Card as="section" className={className}>
      <h2 className="text-label text-text-sub">오늘 매출</h2>
      <Amount
        value={data.sales}
        tone="income"
        className="mt-1 block text-display-sm whitespace-nowrap lg:text-display"
      />
      <p className={cn("mt-2 flex items-center gap-1.5 text-label", tone)}>
        {Icon ? <Icon className="size-4 shrink-0" aria-hidden="true" /> : null}
        {comparison.message}
      </p>
    </Card>
  );
}
