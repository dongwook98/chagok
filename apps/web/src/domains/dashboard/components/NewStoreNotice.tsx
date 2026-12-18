import { useQuickEntryStore } from "@/domains/app-shell";
import { BTN, EMPTY } from "@/shared/config";
import { Button, Card, EmptyState } from "@/shared/ui";

import { useDashboard } from "../hooks/use-dashboard";

/**
 * 신규 매장(오늘·이번 달 데이터가 모두 0이고 최근 기록도 없어요): 화면 맨 위에 첫 입력을 안내해요 (DASHBOARD 10) * 7일/30일 구간(`salesTrend`)과 상관없이 정해요: 구간을 바꿔도 안내가 깜빡이지 않고, 쉬었다 와도 오해하지 않아요.
 */
export function NewStoreNotice() {
  const openQuickEntry = useQuickEntryStore((s) => s.open);
  const { data: isNewStore } = useDashboard(
    (d) =>
      d.today.sales === 0 &&
      d.today.expenses === 0 &&
      d.monthToDate.sales === 0 &&
      d.monthToDate.expenses === 0 &&
      d.recentActivities.length === 0,
  );
  if (!isNewStore) return null;
  return (
    <Card as="section" aria-label={EMPTY.dashboard.title}>
      <EmptyState
        title={EMPTY.dashboard.title}
        description={EMPTY.dashboard.description}
        className="py-4"
        action={<Button onClick={() => openQuickEntry("sale")}>{BTN.addSale}</Button>}
      />
    </Card>
  );
}
