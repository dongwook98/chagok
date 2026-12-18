import type { ReactNode } from "react";

import { AppShell } from "@/domains/app-shell";
import { BusinessDateProvider } from "@/shared/lib";
import { getServerBusinessDate } from "@/shared/server";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <BusinessDateProvider date={getServerBusinessDate()}>
      <AppShell>{children}</AppShell>
    </BusinessDateProvider>
  );
}
