"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";

import type { IsoDate } from "@chagok/contracts";

import { ApiError } from "@/shared/api";
import { CLOSING, ERR, LABEL } from "@/shared/config";
import { formatMonthDay, useBusinessDate } from "@/shared/lib";
import { ErrorState, LoadingState } from "@/shared/ui";

import { closingQueries } from "../api/closing.queries";
import { resolveClosingDate } from "../model/cash";
import { ClosingDateNav } from "./ClosingDateNav";
import { ClosingForm } from "./ClosingForm";
import { ClosingStatusBadge } from "./ClosingStatusBadge";

type ClosingScreenProps = {
  /** `?date=YYYY-MM-DD`. 없거나 틀렸거나 미래면 오늘이에요 */
  initialDate?: string;
};

/**
 * `/closing` 화면 (CLOSING.md). 헤더(제목 · 날짜 이동 · 상태 배지) 아래 마감 폼.
 * 날짜를 바꾸면 주소의 `?date=`도 바꾸고, 새 날짜를 불러오는 동안 이전 값을 보여줘요 (`aria-busy`).
 */
export function ClosingScreen({ initialDate }: ClosingScreenProps) {
  const today = useBusinessDate();
  const [picked, setPicked] = useState<IsoDate | null>(null);
  const date = picked ?? resolveClosingDate(initialDate, today);
  const query = useQuery({ ...closingQueries.status(date), placeholderData: keepPreviousData });
  const badgeRef = useRef<HTMLSpanElement>(null);
  const [focusStartingCash, setFocusStartingCash] = useState(false);
  const clearFocusStartingCash = useCallback(() => setFocusStartingCash(false), []);

  function changeDate(next: IsoDate) {
    setPicked(next);
    // 새로고침·공유해도 같은 날짜가 열리게 주소만 바꿔요 (Next가 useSearchParams와 맞춰요)
    const url = new URL(window.location.href);
    if (next === today) url.searchParams.delete("date");
    else url.searchParams.set("date", next);
    window.history.replaceState(null, "", url);
  }

  const closing = query.data;
  const busy = query.isPlaceholderData;
  // 카드 제목은 지금 보여주는 데이터의 날짜를 따라요 (새 날짜를 불러오는 동안 이전 값이 보여서)
  const shownDate = closing?.date ?? date;
  const dayLabel = shownDate === today ? LABEL.today : formatMonthDay(shownDate);

  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-4">
        <h1 className="text-title-1 text-text max-lg:text-title-3">{CLOSING.title}</h1>
        <ClosingDateNav date={date} today={today} onChange={changeDate} />
        {closing && !busy ? <ClosingStatusBadge ref={badgeRef} status={closing.status} /> : null}
      </header>
      {closing ? (
        <ClosingForm
          key={`${closing.date}:${closing.status}`}
          closing={closing}
          dayLabel={dayLabel}
          busy={busy}
          focusStartingCash={focusStartingCash}
          onStartingCashFocused={clearFocusStartingCash}
          onClosed={() => requestAnimationFrame(() => badgeRef.current?.focus())}
          onReopened={() => setFocusStartingCash(true)}
        />
      ) : query.isError ? (
        <ErrorState
          title={CLOSING.loadError}
          description={
            query.error instanceof ApiError && query.error.code === "NETWORK"
              ? ERR.NETWORK
              : ERR.INTERNAL
          }
          onRetry={() => void query.refetch()}
        />
      ) : (
        <LoadingState className="min-h-60" />
      )}
    </div>
  );
}
