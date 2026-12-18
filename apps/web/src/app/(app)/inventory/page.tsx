import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";

import { InventoryScreen, prefetchInventoryScreen } from "@/domains/inventory";
import { getServerQueryClient } from "@/shared/server";

export const metadata: Metadata = { title: "재고" };

export default async function InventoryPage() {
  const queryClient = await getServerQueryClient();
  await prefetchInventoryScreen(queryClient);
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <InventoryScreen />
    </HydrationBoundary>
  );
}
