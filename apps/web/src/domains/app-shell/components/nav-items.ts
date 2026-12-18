import {
  CalendarCheck,
  House,
  LayoutDashboard,
  type LucideIcon,
  NotebookText,
  Package,
  Receipt,
  Settings,
  TrendingUp,
} from "lucide-react";

import { NAV, ROUTES } from "@/shared/config";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** 이 경로(와 하위 경로)에서 활성으로 봐요. 생략하면 `href`만 */
  matches?: readonly string[];
};

/** 데스크탑 사이드바 메뉴 6개 (DECISIONS) */
export const SIDEBAR_ITEMS: readonly NavItem[] = [
  { href: ROUTES.dashboard, label: NAV.dashboard, icon: LayoutDashboard },
  { href: ROUTES.sales, label: NAV.sales, icon: TrendingUp },
  { href: ROUTES.expenses, label: NAV.expenses, icon: Receipt },
  { href: ROUTES.inventory, label: NAV.inventory, icon: Package },
  { href: ROUTES.closing, label: NAV.closing, icon: CalendarCheck },
  { href: ROUTES.settings, label: NAV.settings, icon: Settings },
];

/** 모바일·태블릿 하단 탭: 홈 · 기록 | ＋입력(가운데, 별도 버튼) | 재고 · 마감 */
export const TAB_ITEMS_BEFORE: readonly NavItem[] = [
  { href: ROUTES.dashboard, label: NAV.home, icon: House },
  {
    href: ROUTES.sales,
    label: NAV.records,
    icon: NotebookText,
    matches: [ROUTES.sales, ROUTES.expenses],
  },
];
export const TAB_ITEMS_AFTER: readonly NavItem[] = [
  { href: ROUTES.inventory, label: NAV.inventory, icon: Package },
  { href: ROUTES.closing, label: NAV.closing, icon: CalendarCheck },
];

export function isActive(pathname: string, item: NavItem): boolean {
  return (item.matches ?? [item.href]).some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}
