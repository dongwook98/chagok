import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata } from "next";

import { ClosingScreen, prefetchClosingScreen } from "@/domains/closing";
import { getServerBusinessDate, getServerQueryClient } from "@/shared/server";

export const metadata: Metadata = { title: "마감" };

type ClosingPageProps = { searchParams: Promise<{ date?: string | string[] }> };

/** `/closing?date=YYYY-MM-DD` (CLOSING.md). 없거나 틀렸거나 미래 날짜면 오늘이에요 */
export default async function ClosingPage({ searchParams }: ClosingPageProps) {
  const { date: raw } = await searchParams;
  const queryClient = await getServerQueryClient();
  const date = await prefetchClosingScreen(
    queryClient,
    Array.isArray(raw) ? raw[0] : raw,
    getServerBusinessDate(),
  );
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <ClosingScreen initialDate={date} />
    </HydrationBoundary>
  );
}
