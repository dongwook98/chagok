"use client";

import { useId } from "react";

import type { SalesListParams } from "@chagok/contracts";

import { SALES } from "@/shared/config";
import { cn, useBusinessDate } from "@/shared/lib";
import { SegmentedControl, type SegmentedOption } from "@/shared/ui";

import type { ResolvedPeriod, SalesPeriodPreset } from "../model/period";
import { useSalesPeriodStore } from "../model/period.store";

const OPTIONS: readonly SegmentedOption<SalesPeriodPreset>[] = [
  { value: "thisMonth", label: SALES.period.thisMonth },
  { value: "lastMonth", label: SALES.period.lastMonth },
  { value: "custom", label: SALES.period.custom },
];

type SalesPeriodFilterProps = {
  period: ResolvedPeriod;
  /** 지금 보고 있는 기간 (직접 선택으로 바꿀 때 시작값) */
  current: SalesListParams;
};

/** 기간: 이번 달 | 지난 달 | 직접 선택(+ 시작일·종료일). 기간 오류는 아래에 `role="alert"` (SALES 4·5) */
export function SalesPeriodFilter({ period, current }: SalesPeriodFilterProps) {
  const today = useBusinessDate();
  const preset = useSalesPeriodStore((s) => s.preset);
  const custom = useSalesPeriodStore((s) => s.custom);
  const selectPreset = useSalesPeriodStore((s) => s.selectPreset);
  const selectCustom = useSalesPeriodStore((s) => s.selectCustom);
  const setCustom = useSalesPeriodStore((s) => s.setCustom);
  const errorId = useId();
  const range = custom ?? current;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <SegmentedControl
          aria-label={SALES.period.label}
          options={OPTIONS}
          value={preset}
          onChange={(next) => (next === "custom" ? selectCustom(current) : selectPreset(next))}
        />
        {preset === "custom" ? (
          <div className="flex items-center gap-2">
            <DateInput
              label={SALES.period.from}
              value={range.from}
              max={today}
              invalid={!period.ok && period.field === "from"}
              errorId={errorId}
              onChange={(from) => setCustom({ ...range, from })}
            />
            <span aria-hidden="true" className="text-text-sub">
              ~
            </span>
            <DateInput
              label={SALES.period.to}
              value={range.to}
              max={today}
              invalid={!period.ok && period.field === "to"}
              errorId={errorId}
              onChange={(to) => setCustom({ ...range, to })}
            />
          </div>
        ) : null}
      </div>
      {!period.ok ? (
        <p id={errorId} role="alert" className="text-caption text-danger">
          {period.error}
        </p>
      ) : null}
    </div>
  );
}

type DateInputProps = {
  label: string;
  value: string;
  max: string;
  invalid: boolean;
  errorId: string;
  onChange: (value: string) => void;
};

function DateInput({ label, value, max, invalid, errorId, onChange }: DateInputProps) {
  const id = useId();
  return (
    <span className="flex flex-col">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        type="date"
        value={value}
        max={max}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorId : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          "num h-11 rounded-control bg-surface-sunken px-3 text-label text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          invalid && "outline-2 outline-danger",
        )}
      />
    </span>
  );
}
