import { useQuickEntryStore } from "@/domains/app-shell";
import { BTN, EMPTY } from "@/shared/config";
import { Button, Card, EmptyState } from "@/shared/ui";

import { useDashboard } from "../hooks/use-dashboard";
import { hasTrendSales } from "../model/trend";

/** 신규 매장(오늘·이번 달 데이터가 모두 0, 추이도 전부 0): 화면 맨 위에 첫 입력을 안내해요 (DASHBOARD 10) */
export function NewStoreNotice() {
  const openQuickEntry = useQuickEntryStore((s) => s.open);
  const { data: isNewStore } = useDashboard(
    (d) =>
      d.today.sales === 0 &&
      d.today.expenses === 0 &&
      d.monthToDate.sales === 0 &&
      d.monthToDate.expenses === 0 &&
      !hasTrendSales(d.salesTrend),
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
