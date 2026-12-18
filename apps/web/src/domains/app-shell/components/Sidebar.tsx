"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { BTN, ROUTES } from "@/shared/config";
import { cn } from "@/shared/lib";
import { StackMark } from "@/shared/ui";
import { Button } from "@/shared/ui";

import { useQuickEntryStore } from "../model/quick-entry.store";
import { isActive, SIDEBAR_ITEMS } from "./nav-items";

/** 데스크탑(≥1024) 좌측 사이드바 240px: 상단 ＋입력, 메뉴 6개 */
export function Sidebar() {
  const pathname = usePathname();
  const openQuickEntry = useQuickEntryStore((s) => s.open);
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col gap-6 border-r border-border bg-surface px-4 py-6 lg:flex">
      <Link
        href={ROUTES.dashboard}
        className="flex h-10 items-center gap-2 rounded-control px-2 text-title-3 text-text"
      >
        <StackMark className="size-6 text-primary" />
        차곡
      </Link>
      <Button size="lg" onClick={() => openQuickEntry()}>
        <Plus className="size-5" aria-hidden="true" />
        {BTN.quickEntry}
      </Button>
      <nav aria-label="주 메뉴">
        <ul className="flex flex-col gap-1">
          {SIDEBAR_ITEMS.map((item) => {
            const active = isActive(pathname, item);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "duration-fast flex h-12 items-center gap-3 rounded-control px-3 text-body-strong transition-colors ease-standard",
                    active
                      ? "bg-primary-tint text-primary"
                      : "text-text-sub hover:bg-surface-sunken hover:text-text",
                  )}
                >
                  <item.icon className="size-5" aria-hidden="true" />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
