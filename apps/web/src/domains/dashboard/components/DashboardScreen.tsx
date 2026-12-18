"use client";

import { AsyncBoundary } from "@/shared/ui";

import { DashboardBlocks } from "./DashboardBlocks";
import { DashboardLoading } from "./DashboardLoading";

/**
 * `/dashboard` 화면. 블록이 모두 같은 응답(`GET /dashboard`) 하나를 읽으니 경계도 하나예요:
 * 로딩은 영역별 `LoadingState`, 실패는 `ErrorState`(다시 시도 = 경계 리셋 + 재조회)로 본문을 대신해요.
 */
export function DashboardScreen() {
  return (
    <div className="flex flex-col gap-3 md:gap-4 lg:gap-6">
      <h1 className="sr-only">대시보드</h1>
      <AsyncBoundary loading={<DashboardLoading />} errorTitle="대시보드를 불러오지 못했어요">
        <DashboardBlocks />
      </AsyncBoundary>
    </div>
  );
}
