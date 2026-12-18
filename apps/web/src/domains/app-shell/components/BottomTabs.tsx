"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { BTN } from "@/shared/config";
import { cn } from "@/shared/lib";

import { useQuickEntryStore } from "../model/quick-entry.store";
import { isActive, type NavItem, TAB_ITEMS_AFTER, TAB_ITEMS_BEFORE } from "./nav-items";

const TAB = "flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-micro";

function TabLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isActive(pathname, item);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(TAB, active ? "text-primary" : "text-text-sub")}
    >
      <item.icon className="size-6" aria-hidden="true" />
      {item.label}
    </Link>
  );
}

/** 모바일·태블릿(<1024) 하단 탭: 56px + safe-area. 가운데 ＋입력은 이동하지 않고 시트를 열어요 */
export function BottomTabs() {
  const pathname = usePathname();
  const openQuickEntry = useQuickEntryStore((s) => s.open);
  return (
    <nav
      aria-label="하단 메뉴"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface pr-safe pb-safe pl-safe lg:hidden"
    >
      <div className="mx-auto flex max-w-lg">
        {TAB_ITEMS_BEFORE.map((item) => (
          <TabLink key={item.href} item={item} pathname={pathname} />
        ))}
        <button type="button" onClick={() => openQuickEntry()} className={cn(TAB, "text-text")}>
          <span className="flex h-8 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Plus className="size-6" aria-hidden="true" />
          </span>
          {BTN.quickEntry}
        </button>
        {TAB_ITEMS_AFTER.map((item) => (
          <TabLink key={item.href} item={item} pathname={pathname} />
        ))}
      </div>
    </nav>
  );
}
