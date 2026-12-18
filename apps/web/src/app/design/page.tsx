import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { notFound } from "next/navigation";

import { healthQueries } from "@/shared/api";
import { getServerQueryClient } from "@/shared/server";

import { DesignShowcase } from "./_components/DesignShowcase";

export default async function DesignPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const queryClient = await getServerQueryClient();
  await queryClient.prefetchQuery(healthQueries.status());
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <div className="pt-safe pb-safe">
        <DesignShowcase />
      </div>
    </HydrationBoundary>
  );
}
