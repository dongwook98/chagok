"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

import type { IsoDate } from "@chagok/contracts";
import { IsoDateSchema } from "@chagok/contracts";

import { CLOSING, LABEL } from "@/shared/config";
import { addDays, formatKoreanDate } from "@/shared/lib";
import { Badge } from "@/shared/ui";

type ClosingDateNavProps = {
  date: IsoDate;
  /** 오늘(KST). 이후 날짜로는 갈 수 없어요 */
  today: IsoDate;
  onChange: (date: IsoDate) => void;
};

/** 이보다 이른 날짜는 연도를 입력하는 중으로 봐요 */
const MIN_DATE = "2000-01-01";

const ICON_BUTTON =
  "flex size-11 items-center justify-center rounded-control text-text-sub transition-colors duration-fast hover:bg-surface-sunken disabled:cursor-not-allowed disabled:text-text-disabled disabled:hover:bg-transparent";

/**
 * 헤더의 날짜 이동: [‹] 12월 18일 (금) [›] (CLOSING 1·6). 가운데 날짜는 투명한 `<input type="date">`가 덮고 있어
 * 누르면 OS 날짜 선택기가 열리고, 키보드(화살표)·스크린 리더도 그대로 동작해요.
 */
export function ClosingDateNav({ date, today, onChange }: ClosingDateNavProps) {
  const isToday = date === today;
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-label={CLOSING.prevDay}
        onClick={() => onChange(addDays(date, -1))}
        className={ICON_BUTTON}
      >
        <ChevronLeft className="size-5" aria-hidden="true" />
      </button>
      <div className="relative flex h-11 items-center gap-2 rounded-control px-2 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary hover:bg-surface-sunken">
        <span aria-live="polite" className="text-body-strong whitespace-nowrap text-text">
          {formatKoreanDate(date)}
        </span>
        {isToday ? <Badge tone="primary">{LABEL.today}</Badge> : null}
        <CalendarDays className="size-5 text-text-sub" aria-hidden="true" />
        <input
          type="date"
          aria-label={CLOSING.date}
          value={date}
          min={MIN_DATE}
          max={today}
          onChange={(event) => {
            const parsed = IsoDateSchema.safeParse(event.target.value);
            // 키보드로 연도를 치는 중(0002-…)에는 이동하지 않아요
            if (parsed.success && parsed.data >= MIN_DATE && parsed.data <= today)
              onChange(parsed.data);
          }}
          onClick={(event) => {
            try {
              event.currentTarget.showPicker();
            } catch {
              // showPicker를 못 쓰는 브라우저는 기본 동작(포커스)만 해요
            }
          }}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </div>
      <button
        type="button"
        aria-label={CLOSING.nextDay}
        disabled={isToday}
        onClick={() => onChange(addDays(date, 1))}
        className={ICON_BUTTON}
      >
        <ChevronRight className="size-5" aria-hidden="true" />
      </button>
    </div>
  );
}
