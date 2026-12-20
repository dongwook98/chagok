"use client";

import type { ReactNode } from "react";

import { BottomTabs } from "./BottomTabs";
import { MobileHeader } from "./MobileHeader";
import { QuickEntrySheet } from "./QuickEntrySheet";
import { ShellDate } from "./ShellDate";
import { ShellStoreName } from "./ShellStoreName";
import { Sidebar } from "./Sidebar";

/**
 * `(app)` 라우트 그룹의 틀: 모바일 헤더 + 하단 탭, 데스크탑 사이드바 + 헤더.
 * 데스크탑 헤더는 왼쪽에 매장 이름, 오른쪽에 날짜예요.
 * `banner`는 맨 위에 끼우는 안내 띠예요. app 라우트가 다른 도메인(둘러보기 배너)을 조합해 넘겨요 (도메인끼리 import하지 않으려고).
 */
export function AppShell({ children, banner }: { children: ReactNode; banner?: ReactNode }) {
  return (
    <div className="min-h-dvh lg:pl-60">
      {banner}
      <Sidebar />
      <MobileHeader />
      <header className="sticky top-0 z-10 hidden bg-background lg:block">
        <div className="mx-auto flex h-16 max-w-300 items-center justify-between px-8">
          <ShellStoreName className="truncate text-body-strong text-text" />
          <ShellDate className="text-label text-text-sub" />
        </div>
      </header>
      <main className="mx-auto w-full max-w-300 px-4 pt-2 pb-tabbar md:px-8 lg:pb-8">
        {children}
      </main>
      <BottomTabs />
      <QuickEntrySheet />
    </div>
  );
}
