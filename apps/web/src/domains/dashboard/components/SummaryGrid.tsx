import type { Dashboard } from "@chagok/contracts";

import { formatMonthDay, monthStart } from "@/shared/lib";

import { useDashboard } from "../hooks/use-dashboard";
import { ClosingStatusCard } from "./ClosingStatusCard";
import { MetricCard } from "./MetricCard";

const selectSummary = (d: Dashboard) => ({
  todayExpenses: d.today.expenses,
  monthSales: d.monthToDate.sales,
  monthExpenses: d.monthToDate.expenses,
});

/**
 * S2~S5. DOM 순서는 데스크탑(2×2: S2·S3 / S4·S5)과 같고,
 * 모바일·태블릿은 CSS `order`로 S2·S5 / S3·S4로 보여줘요 (DASHBOARD 2).
 */
export function SummaryGrid({ className }: { className?: string }) {
  const { data, date } = useDashboard(selectSummary);
  const period = `${formatMonthDay(monthStart(date))} ~ ${formatMonthDay(date)}`;
  return (
    <div className={className}>
      <div className="grid h-full grid-cols-2 gap-3 md:gap-4 lg:gap-6">
        <MetricCard
          label="오늘 지출"
          value={data.todayExpenses}
          tone="expense"
          className="order-1 lg:order-none"
        />
        <MetricCard
          label="이번 달 매출"
          value={data.monthSales}
          caption={period}
          className="order-3 lg:order-none"
        />
        <MetricCard
          label="이번 달 지출"
          value={data.monthExpenses}
          tone="expense"
          className="order-4 lg:order-none"
        />
        <ClosingStatusCard className="order-2 lg:order-none" />
      </div>
    </div>
  );
}
