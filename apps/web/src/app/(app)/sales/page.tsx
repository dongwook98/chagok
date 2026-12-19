import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";

import { QuickEntryButton } from "@/domains/app-shell";
import { prefetchSalesScreen, SalesScreen } from "@/domains/sales";
import { BTN } from "@/shared/config";
import { getServerBusinessDate, getServerQueryClient } from "@/shared/server";

export const metadata: Metadata = { title: "매출" };

export default async function SalesPage() {
  const queryClient = await getServerQueryClient();
  await prefetchSalesScreen(queryClient, getServerBusinessDate());
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SalesScreen addAction={<QuickEntryButton type="sale">{BTN.addSale}</QuickEntryButton>} />
    </HydrationBoundary>
  );
}
