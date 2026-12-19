import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";

import { AccountCard, authQueries } from "@/domains/auth";
import { prefetchSettingsScreen, SettingsScreen } from "@/domains/store";
import { getServerQueryClient } from "@/shared/server";

export const metadata: Metadata = { title: "설정" };

export default async function SettingsPage() {
  const queryClient = await getServerQueryClient();
  await Promise.all([
    prefetchSettingsScreen(queryClient),
    queryClient.prefetchQuery(authQueries.me()),
  ]);
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SettingsScreen accountCard={<AccountCard />} />
    </HydrationBoundary>
  );
}
