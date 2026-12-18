"use client";

import { useSuspenseQuery } from "@tanstack/react-query";

import { healthQueries } from "@/shared/api";
import { Card } from "@/shared/ui";

/** 서버에서 prefetch한 `GET /health`를 hydrate해서 보여줘요. 개발 전용 예시예요. */
export function ApiHealthCard() {
  const { data } = useSuspenseQuery(healthQueries.status());
  return (
    <Card className="flex flex-col gap-1">
      <p className="text-label">목업 API 서버가 응답했어요</p>
      <p className="num text-caption text-text-sub">서버 시각 {data.serverTime}</p>
    </Card>
  );
}
