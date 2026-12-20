import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { AppShell } from "@/domains/app-shell";
import { authQueries, DemoBanner } from "@/domains/auth";
import { storeQueries } from "@/domains/store";
import { BusinessDateProvider } from "@/shared/lib";
import { getServerBusinessDate, getServerQueryClient } from "@/shared/server";

export default async function AppLayout({ children }: { children: ReactNode }) {
  // 데스크탑 헤더의 매장 이름(`ShellStoreName`)이 `['store']`를 구독해요. 페이지의 HydrationBoundary보다 위라서
  // 여기서 먼저 채워 두지 않으면 페이지가 `['store']`를 hydrate하지 못해요. prefetchQuery는 실패해도 throw하지 않아요
  const queryClient = await getServerQueryClient();
  // 둘러보기 배너(`me.isDemo`)도 첫 화면부터 보이게 같이 채워요 (늦게 뜨면 화면이 밀려요)
  await Promise.all([
    queryClient.prefetchQuery(storeQueries.detail()),
    queryClient.prefetchQuery(authQueries.me()),
  ]);
  return (
    <BusinessDateProvider date={getServerBusinessDate()}>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <AppShell banner={<DemoBanner />}>{children}</AppShell>
      </HydrationBoundary>
    </BusinessDateProvider>
  );
}
