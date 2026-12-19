import { DASHBOARD_RANGES, type DashboardRange } from "@chagok/contracts";

import { useQuickEntryStore } from "@/domains/app-shell";
import { BTN, EMPTY } from "@/shared/config";
import { cn, formatWon } from "@/shared/lib";
import { Button, Card, EmptyState, SegmentedControl } from "@/shared/ui";

import { useDashboard } from "../hooks/use-dashboard";
import { useDashboardRangeStore } from "../model/range.store";
import { hasTrendSales, sumTrend, toTrendBars } from "../model/trend";
import { SalesTrendChart } from "./SalesTrendChart";

const RANGE_OPTIONS = DASHBOARD_RANGES.map((range) => ({ value: range, label: `${range}일` }));

/** C1 매출 추이: 7일/30일 전환 + 막대 차트. 구간을 바꾸는 동안 이전 차트를 흐리게 유지해요 */
export function SalesTrendCard({ className }: { className?: string }) {
  const range = useDashboardRangeStore((s) => s.range);
  const setRange = useDashboardRangeStore((s) => s.setRange);
  const openQuickEntry = useQuickEntryStore((s) => s.open);
  // select 결과는 TanStack이 구조 공유로 같은 값이면 같은 참조를 줘요: 차트가 막대를 다시 만들지 않아요
  const {
    data,
    range: shownRange,
    isStale,
  } = useDashboard((d) => ({
    total: sumTrend(d.salesTrend),
    hasSales: hasTrendSales(d.salesTrend),
    bars: toTrendBars(d.salesTrend, d.date),
  }));
  const label = `최근 ${shownRange}일 ${formatWon(data.total)}`;

  return (
    <Card as="section" className={className}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-title-3 text-text">매출 추이</h2>
          <p className="num mt-0.5 text-label text-text-sub">{label}</p>
        </div>
        <SegmentedControl
          aria-label="추이 구간"
          options={RANGE_OPTIONS}
          value={range}
          onChange={(next: DashboardRange) => setRange(next)}
        />
      </div>
      <div
        aria-busy={isStale}
        className={cn(
          "duration-base mt-4 transition-opacity ease-standard",
          isStale && "opacity-60",
        )}
      >
        {data.hasSales ? (
          <SalesTrendChart bars={data.bars} ariaLabel={`매출 추이, ${label}`} />
        ) : (
          <EmptyState
            title={EMPTY.dashboardTrend.title}
            description={EMPTY.dashboardTrend.description}
            className="py-6"
            action={
              <Button variant="secondary" onClick={() => openQuickEntry("sale")}>
                {BTN.addSale}
              </Button>
            }
          />
        )}
      </div>
    </Card>
  );
}
