import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";

import { prefetchSalesScreen, SalesScreen } from "@/domains/sales";
import { getServerBusinessDate, getServerQueryClient } from "@/shared/server";

export const metadata: Metadata = { title: "매출" };

export default async function SalesPage() {
  const queryClient = await getServerQueryClient();
  await prefetchSalesScreen(queryClient, getServerBusinessDate());
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SalesScreen />
    </HydrationBoundary>
  );
}
