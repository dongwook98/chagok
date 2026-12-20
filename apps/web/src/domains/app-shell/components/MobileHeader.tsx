import { Store } from "lucide-react";
import Link from "next/link";

import { NAV, ROUTES } from "@/shared/config";
import { StackMark } from "@/shared/ui";

import { ShellDate } from "./ShellDate";

/** 모바일·태블릿(<1024) 상단 헤더: 로고 · 오늘 날짜 · 설정(매장 아이콘) */
export function MobileHeader() {
  return (
    <header className="bg-background pt-safe group-has-[[data-demo-banner]]/top:pt-0 lg:hidden">
      <div className="mx-auto flex h-14 max-w-300 items-center gap-3 px-4 md:px-8">
        <Link
          href={ROUTES.dashboard}
          className="flex items-center gap-2 rounded-control text-title-3 text-text"
        >
          <StackMark className="size-6 text-primary" />
          차곡
        </Link>
        <ShellDate className="text-label text-text-sub" />
        <Link
          href={ROUTES.settings}
          aria-label={NAV.settings}
          className="-mr-2 ml-auto flex size-11 items-center justify-center rounded-control text-text-sub hover:bg-surface-sunken"
        >
          <Store className="size-6" aria-hidden="true" />
        </Link>
      </div>
    </header>
  );
}
