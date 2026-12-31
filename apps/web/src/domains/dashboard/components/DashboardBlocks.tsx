import { ExpenseCategoriesCard } from "./ExpenseCategoriesCard";
import { InsightCard } from "./InsightCard";
import { LowStockCard } from "./LowStockCard";
import { NewStoreNotice } from "./NewStoreNotice";
import { RecentActivityCard } from "./RecentActivityCard";
import { SalesTrendCard } from "./SalesTrendCard";
import { SummaryGrid } from "./SummaryGrid";
import { TodaySalesCard } from "./TodaySalesCard";
import { ValueChangeAnnouncer } from "./ValueChangeAnnouncer";

/**
 * 블록 배치 (DASHBOARD 2). 모바일 1열 → md 2열 → lg 12열.
 * 신규 매장 안내와 I1(오늘의 한 줄)은 그리드 위 전체 폭이고, 보여줄 게 없으면 자리도 없어요.
 * lg: 요약 S1(5) + 2×2(7) / 중단 C1(8) + C2(4) / 하단 L1(6) + L2(6). md: C1 전체, C2 | L1, L2 전체.
 */
export function DashboardBlocks() {
  return (
    <>
      <ValueChangeAnnouncer />
      <NewStoreNotice />
      <InsightCard />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-12 lg:gap-6">
        <TodaySalesCard className="md:col-span-2 lg:col-span-5" />
        <SummaryGrid className="md:col-span-2 lg:col-span-7" />
        <SalesTrendCard className="md:col-span-2 lg:col-span-8" />
        <ExpenseCategoriesCard className="lg:col-span-4" />
        <LowStockCard className="lg:col-span-6" />
        <RecentActivityCard className="md:col-span-2 lg:col-span-6" />
      </div>
    </>
  );
}
