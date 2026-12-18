"use client";

import { CalendarDays } from "lucide-react";
import { type Ref, useId } from "react";

import { IsoDateSchema } from "@chagok/contracts";

import { LABEL, SALES } from "@/shared/config";
import { cn, formatKoreanDate } from "@/shared/lib";
import { Badge } from "@/shared/ui";

type SaleDateFieldProps = {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  /** 오늘(KST). 이후 날짜는 고를 수 없어요 (`max`) */
  today: string;
  error?: string;
  readOnly?: boolean;
  ref?: Ref<HTMLInputElement>;
};

/**
 * 폼 상단의 날짜: "12월 18일 (금) [오늘] 📅" 모양으로 보이고, 누르면 OS 날짜 선택기가 열려요.
 * 실제 입력은 그 위를 덮은 투명한 `<input type="date">`라서 키보드(화살표로 날짜 조정)·스크린 리더가 그대로 동작해요.
 */
export function SaleDateField({
  value,
  onChange,
  onBlur,
  today,
  error,
  readOnly,
  ref,
}: SaleDateFieldProps) {
  const errorId = useId();
  const parsed = IsoDateSchema.safeParse(value);
  return (
    <div className="flex flex-col gap-1">
      <div
        className={cn(
          "relative -mx-2 flex h-11 items-center gap-2 self-start rounded-control px-2 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary",
          !readOnly && "hover:bg-surface-sunken",
        )}
      >
        <span className="text-body-strong text-text">
          {parsed.success ? formatKoreanDate(parsed.data) : SALES.form.date}
        </span>
        {value === today ? <Badge tone="primary">{LABEL.today}</Badge> : null}
        <CalendarDays className="size-5 text-text-sub" aria-hidden="true" />
        <input
          ref={ref}
          type="date"
          aria-label={SALES.form.date}
          value={value}
          max={today}
          readOnly={readOnly}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          onClick={(event) => {
            if (readOnly) return;
            try {
              event.currentTarget.showPicker();
            } catch {
              // showPicker를 못 쓰는 브라우저는 기본 동작(포커스)만 해요
            }
          }}
          className={cn(
            "absolute inset-0 size-full opacity-0",
            readOnly ? "cursor-default" : "cursor-pointer",
          )}
        />
      </div>
      {error ? (
        <p id={errorId} className="text-caption text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
