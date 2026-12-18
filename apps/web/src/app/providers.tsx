"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { getQueryClient } from "@/shared/api";
import { Toaster } from "@/shared/ui";

export function Providers({ children }: { children: ReactNode }) {
  // 브라우저에서는 하나를 계속 써요. useState로 만들면 Suspense 중에 버려질 수 있어요.
  return (
    <QueryClientProvider client={getQueryClient()}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}
