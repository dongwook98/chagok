"use client";

import { useShallow } from "zustand/react/shallow";

import type { IsoDate } from "@chagok/contracts";

import { SegmentedControl, type SegmentedOption } from "@/shared/ui";

import { useExpenseFilterStore } from "../model/filter.store";
import {
  type CustomRange,
  PERIOD_LABELS,
  PERIOD_PRESETS,
  type PeriodPreset,
} from "../model/period";
import { DateField } from "./DateField";

const OPTIONS: SegmentedOption<PeriodPreset>[] = PERIOD_PRESETS.map((value) => ({
  value,
  label: PERIOD_LABELS[value],
}));

type PeriodFilterProps = {
  preset: PeriodPreset;
  range: CustomRange;
  today: IsoDate;
  /** 기간 오류 (`VAL.range.*`, `VAL.date.future`) */
  error?: string;
};

/** 기간 필터: 이번 달 | 지난 달 | 직접 선택 (직접 선택이면 날짜 2개). EXPENSES 2·5 */
export function PeriodFilter({ preset, range, today, error }: PeriodFilterProps) {
  const { setPreset, setCustom } = useExpenseFilterStore(
    useShallow((s) => ({ setPreset: s.setPreset, setCustom: s.setCustom })),
  );
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-end">
      <SegmentedControl
        aria-label="기간"
        options={OPTIONS}
        value={preset}
        onChange={(next) => setPreset(next, range)}
        className="self-start"
      />
      {preset === "custom" ? (
        <div className="flex flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-2 md:w-88">
            <DateField
              label="시작일"
              value={range.from}
              max={today}
              onChange={(from) => {
                if (from) setCustom({ ...range, from });
              }}
            />
            <DateField
              label="종료일"
              value={range.to}
              max={today}
              onChange={(to) => {
                if (to) setCustom({ ...range, to });
              }}
            />
          </div>
          {error ? (
            <p role="alert" className="text-caption text-danger">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
