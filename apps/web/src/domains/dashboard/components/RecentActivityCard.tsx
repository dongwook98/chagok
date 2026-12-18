import {
  Lock,
  LockOpen,
  type LucideIcon,
  PackageCheck,
  PackagePlus,
  Receipt,
  TrendingUp,
} from "lucide-react";

import type { ActivityType } from "@chagok/contracts";

import { EMPTY } from "@/shared/config";
import { formatRelativeTime, useNow } from "@/shared/lib";
import { Card, EmptyState, ListItem, type ListItemIconTone } from "@/shared/ui";

import { useDashboard } from "../hooks/use-dashboard";

/** DASHBOARD 9: 기록 종류별 아이콘. 매출은 `primary-tint`, 지출은 `expense-tint` */
const ACTIVITY_STYLE: Record<ActivityType, { icon: LucideIcon; tone: ListItemIconTone }> = {
  "sale.created": { icon: TrendingUp, tone: "primary" },
  "sale.updated": { icon: TrendingUp, tone: "primary" },
  "sale.deleted": { icon: TrendingUp, tone: "primary" },
  "expense.created": { icon: Receipt, tone: "expense" },
  "expense.updated": { icon: Receipt, tone: "expense" },
  "expense.deleted": { icon: Receipt, tone: "expense" },
  "stock.adjusted": { icon: PackageCheck, tone: "neutral" },
  "item.created": { icon: PackagePlus, tone: "neutral" },
  "day.closed": { icon: Lock, tone: "neutral" },
  "day.reopened": { icon: LockOpen, tone: "neutral" },
};

/** L2 최근 운영 기록 5건. 행은 정보 표시라 누를 수 없어요 */
export function RecentActivityCard({ className }: { className?: string }) {
  const { data: activities } = useDashboard((d) => d.recentActivities);
  // 서버 렌더·hydration에서는 null이라 시간을 비워 두고, 그린 뒤에 채워요 (RENDERING 3)
  const now = useNow();

  return (
    <Card as="section" className={className}>
      <h2 className="text-title-3 text-text">최근 운영 기록</h2>
      {activities.length === 0 ? (
        <EmptyState
          title={EMPTY.dashboardActivity.title}
          description={EMPTY.dashboardActivity.description}
          className="py-6"
        />
      ) : (
        <ul className="mt-2">
          {activities.map((activity) => {
            const { icon: Icon, tone } = ACTIVITY_STYLE[activity.type];
            return (
              <ListItem
                key={activity.id}
                icon={<Icon className="size-5" aria-hidden="true" />}
                iconTone={tone}
                title={activity.summary}
                trailing={
                  now ? (
                    <time dateTime={activity.createdAt} className="text-caption text-text-sub">
                      {formatRelativeTime(activity.createdAt, now)}
                    </time>
                  ) : null
                }
              />
            );
          })}
        </ul>
      )}
    </Card>
  );
}
