"use client";

import { formatKoreanDate, useBusinessDate } from "@/shared/lib";

/** 헤더의 오늘 날짜 ("12월 18일 (금)"). 자정이 지나면 탭이 다시 보일 때 바뀌어요 */
export function ShellDate({ className }: { className?: string }) {
  const date = useBusinessDate();
  return (
    <time dateTime={date} className={className}>
      {formatKoreanDate(date)}
    </time>
  );
}
