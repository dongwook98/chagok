"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useEffect, useState } from "react";

import { enableMocking, isMockingEnabled } from "@/shared/mocks";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  // 핸들러가 없거나 개발 모드가 아니면 mock 준비를 기다리지 않아요
  const [ready, setReady] = useState(!isMockingEnabled);

  useEffect(() => {
    if (isMockingEnabled) {
      void enableMocking().then(() => setReady(true));
    }
  }, []);

  if (!ready) return null;
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
