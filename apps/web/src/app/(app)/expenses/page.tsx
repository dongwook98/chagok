import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import type { Metadata } from "next";

import { QuickEntryButton } from "@/domains/app-shell";
import { ExpensesScreen, prefetchExpensesScreen } from "@/domains/expenses";
import { BTN } from "@/shared/config";
import { getServerBusinessDate, getServerQueryClient } from "@/shared/server";

export const metadata: Metadata = { title: "지출" };

export default async function ExpensesPage() {
  const queryClient = await getServerQueryClient();
  await prefetchExpensesScreen(queryClient, getServerBusinessDate());
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ExpensesScreen
        addAction={
          <QuickEntryButton entry="expense">
            <Plus className="size-5" aria-hidden="true" />
            {BTN.addExpense}
          </QuickEntryButton>
        }
      />
    </HydrationBoundary>
  );
}
