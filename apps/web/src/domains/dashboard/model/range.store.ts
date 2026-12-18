import { create } from "zustand";

import type { DashboardRange } from "@chagok/contracts";

type DashboardRangeState = {
  /** C1 매출 추이 구간(일). 서버 데이터가 아니라 화면 선택값이에요 */
  range: DashboardRange;
  setRange: (range: DashboardRange) => void;
};

export const useDashboardRangeStore = create<DashboardRangeState>()((set) => ({
  range: 7,
  setRange: (range) => set({ range }),
}));
