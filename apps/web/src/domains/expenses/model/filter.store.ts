import { create } from "zustand";

import type { CustomRange, PeriodPreset } from "./period";

type ExpenseFilterState = {
  preset: PeriodPreset;
  /** "직접 선택"에서 고른 기간. 처음 고를 때 지금 보이는 기간으로 채워요 */
  custom: CustomRange | null;
  /** `null`이면 카테고리 전체 */
  categoryId: string | null;
  setPreset: (preset: PeriodPreset, current: CustomRange) => void;
  setCustom: (custom: CustomRange) => void;
  setCategoryId: (categoryId: string | null) => void;
};

/**
 * 지출 화면 필터 (EXPENSES 3 "필터 상태 Zustand"). UI 상태만 두고, 오늘 날짜·목록은 넣지 않아요 (STATE).
 * 기본값은 이번 달·전체예요. `page.tsx`가 같은 기본값(`defaultExpenseListParams`)으로 prefetch해요.
 */
export const useExpenseFilterStore = create<ExpenseFilterState>()((set) => ({
  preset: "thisMonth",
  custom: null,
  categoryId: null,
  setPreset: (preset, current) =>
    set((state) => ({
      preset,
      custom: preset === "custom" && state.custom === null ? current : state.custom,
    })),
  setCustom: (custom) => set({ custom }),
  setCategoryId: (categoryId) => set({ categoryId }),
}));

export const INITIAL_EXPENSE_FILTER = {
  preset: "thisMonth",
  custom: null,
  categoryId: null,
} as const;
