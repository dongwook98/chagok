"use client";

import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { BUSINESS_TYPE_LABELS } from "@chagok/contracts";

import { NAV } from "@/shared/config";
import { Badge } from "@/shared/ui";

import { storeQueries } from "../api/store.queries";
import { ExpenseCategoryCard } from "./ExpenseCategoryCard";
import { FixedCostCard } from "./FixedCostCard";
import { StoreInfoCard } from "./StoreInfoCard";

type SettingsScreenProps = {
  /**
   * 3 계정 카드 (이메일·로그아웃). `auth` 도메인이 가지고 있어서 라우트가 넘겨줘요
   * (store → auth import는 허용되지 않아요).
   */
  accountCard: ReactNode;
};

/**
 * `/settings` 화면 (SETTINGS.md). 매장 이름이 `h1`이고 카드 4개(매장 정보 · 지출 카테고리 · 월 고정비 · 계정)를 세로로 쌓아요.
 * 첫 데이터는 `page.tsx`가 `prefetchSettingsScreen`으로 서버에서 불러와 hydrate해요.
 */
export function SettingsScreen({ accountCard }: SettingsScreenProps) {
  const store = useQuery(storeQueries.detail());
  return (
    <div className="mx-auto flex w-full max-w-180 flex-col gap-4 lg:gap-6">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-4">
        <h1 className="min-w-0 text-title-1 text-text max-lg:text-title-3">
          {store.data?.name ?? NAV.settings}
        </h1>
        {store.data ? (
          <Badge tone="primary">{BUSINESS_TYPE_LABELS[store.data.businessType]}</Badge>
        ) : null}
      </header>
      <StoreInfoCard />
      <ExpenseCategoryCard />
      <FixedCostCard />
      {accountCard}
    </div>
  );
}
