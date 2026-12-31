import { Banknote, type LucideIcon, Minus, Receipt, TrendingDown, TrendingUp } from "lucide-react";

import type { Dashboard, Insight } from "@chagok/contracts";

import { LABEL } from "@/shared/config";
import { Card, ListItem, type ListItemIconTone } from "@/shared/ui";

import { useDashboard } from "../hooks/use-dashboard";

const ICON_TONE: Record<Insight["tone"], ListItemIconTone> = {
  positive: "primary",
  caution: "warning",
  neutral: "neutral",
};

const WEEKDAY_ICON: Record<Insight["tone"], LucideIcon> = {
  positive: TrendingUp,
  caution: TrendingDown,
  neutral: Minus,
};

/** 아이콘은 장식이에요. 좋고 나쁨은 문장이 전해요 (색·아이콘만으로 의미를 전달하지 않아요) */
function iconOf({ kind, tone }: Insight): LucideIcon {
  // 종류가 늘면 타입 에러로 알려주도록 Record로 둬요
  const icons: Record<Insight["kind"], LucideIcon> = {
    weekdaySales: WEEKDAY_ICON[tone],
    cashDiffPattern: Banknote,
    expenseShare: Receipt,
  };
  return icons[kind];
}

const selectInsights = (d: Dashboard) => d.insights;

/**
 * I1 오늘의 한 줄: 숫자를 문장으로 풀어줘요 (DASHBOARD 3.1). 문장·우선순위·개수는 서버가 정한 그대로예요.
 * 보여줄 게 없으면(기록이 부족한 매장 포함) 빈 상태 대신 카드를 숨겨요.
 */
export function InsightCard() {
  const { data: insights } = useDashboard(selectInsights);
  if (insights.length === 0) return null;
  return (
    <Card as="section">
      <h2 className="text-label text-text-sub">{LABEL.insights}</h2>
      <ul className="num mt-1 -mb-2">
        {insights.map((insight) => {
          const Icon = iconOf(insight);
          return (
            <ListItem
              key={insight.kind}
              icon={<Icon className="size-5" aria-hidden="true" />}
              iconTone={ICON_TONE[insight.tone]}
              title={insight.message}
              description={insight.detail}
            />
          );
        })}
      </ul>
    </Card>
  );
}
