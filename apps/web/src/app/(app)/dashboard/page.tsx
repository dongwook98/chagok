import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";

import { dashboardQueries, DashboardScreen } from "@/domains/dashboard";
import { todayKst } from "@/shared/lib";
import { getServerQueryClient } from "@/shared/server";

export const metadata: Metadata = { title: "대시보드" };

export default async function DashboardPage() {
  const queryClient = await getServerQueryClient();
  // 클라이언트는 기본 구간(7일)과 같은 키로 읽어요: ['dashboard', 오늘, { range: 7 }]
  await queryClient.prefetchQuery(dashboardQueries.detail(todayKst(), 7));
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <DashboardScreen />
    </HydrationBoundary>
  );
}
