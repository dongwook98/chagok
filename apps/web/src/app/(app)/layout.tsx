import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { AppShell } from "@/domains/app-shell";
import { storeQueries } from "@/domains/store";
import { BusinessDateProvider } from "@/shared/lib";
import { getServerBusinessDate, getServerQueryClient } from "@/shared/server";

export default async function AppLayout({ children }: { children: ReactNode }) {
  // 데스크탑 헤더의 매장 이름(`ShellStoreName`)이 `['store']`를 구독해요. 페이지의 HydrationBoundary보다 위라서
  // 여기서 먼저 채워 두지 않으면 페이지가 `['store']`를 hydrate하지 못해요. prefetchQuery는 실패해도 throw하지 않아요
  const queryClient = await getServerQueryClient();
  await queryClient.prefetchQuery(storeQueries.detail());
  return (
    <BusinessDateProvider date={getServerBusinessDate()}>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <AppShell>{children}</AppShell>
      </HydrationBoundary>
    </BusinessDateProvider>
  );
}
