"use client";

import type { ReactNode } from "react";

import { BottomTabs } from "./BottomTabs";
import { MobileHeader } from "./MobileHeader";
import { QuickEntrySheet } from "./QuickEntrySheet";
import { RecordsSwitch } from "./RecordsSwitch";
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
      <Sidebar />
      {/* 모바일은 안내 띠와 헤더가 한 덩어리로 고정돼요. 위쪽 안전 영역(노치) 여백은 맨 위 요소 하나가 가져요 (띠가 있으면 띠, 없으면 헤더) */}
      <div className="group/top sticky top-0 z-10 lg:static">
        {banner}
        <MobileHeader />
      </div>
      <header className="sticky top-0 z-10 hidden bg-background lg:block">
        <div className="mx-auto flex h-16 max-w-300 items-center justify-between px-8">
          <ShellStoreName className="truncate text-body-strong text-text" />
          <ShellDate className="text-label text-text-sub" />
        </div>
      </header>
      <main className="mx-auto w-full max-w-300 px-4 pt-2 pb-tabbar md:px-8 lg:pb-8">
        <RecordsSwitch />
        {/* 매출|지출을 바꾸는 동안 남아 있는 이전 화면의 금액을 새 화면 것으로 읽지 않게 흐리게 해요 */}
        <div className="duration-fast transition-opacity peer-aria-busy:opacity-60">{children}</div>
      </main>
      <BottomTabs />
      <QuickEntrySheet />
    </div>
  );
}
