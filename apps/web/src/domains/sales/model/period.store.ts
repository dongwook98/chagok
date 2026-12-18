import { create } from "zustand";

import type { CustomRange, SalesPeriodPreset } from "./period";

type SalesPeriodState = {
  /** 기간 탭. 기본 이번 달 (SALES 3: 기간은 UI 상태) */
  preset: SalesPeriodPreset;
  /** 직접 선택한 날짜. "오늘"은 저장하지 않아요 — 프리셋 기간은 렌더 중 오늘로 계산해요 (STATE 2) */
  custom: CustomRange | null;
  selectPreset: (preset: Exclude<SalesPeriodPreset, "custom">) => void;
  /** 직접 선택으로 바꿔요. 시작값은 지금 보고 있는 기간이에요 */
  selectCustom: (initial: CustomRange) => void;
  setCustom: (range: CustomRange) => void;
  reset: () => void;
};

export const useSalesPeriodStore = create<SalesPeriodState>()((set) => ({
  preset: "thisMonth",
  custom: null,
  selectPreset: (preset) => set({ preset }),
  selectCustom: (initial) => set((s) => ({ preset: "custom", custom: s.custom ?? initial })),
  setCustom: (range) => set({ custom: range }),
  reset: () => set({ preset: "thisMonth", custom: null }),
}));
