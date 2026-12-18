import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";

import { ExpensesScreen, prefetchExpensesScreen } from "@/domains/expenses";
import { getServerBusinessDate, getServerQueryClient } from "@/shared/server";

export const metadata: Metadata = { title: "지출" };

export default async function ExpensesPage() {
  const queryClient = await getServerQueryClient();
  await prefetchExpensesScreen(queryClient, getServerBusinessDate());
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ExpensesScreen />
    </HydrationBoundary>
  );
}
