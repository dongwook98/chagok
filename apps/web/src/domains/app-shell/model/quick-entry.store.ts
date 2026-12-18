import { create } from "zustand";

import type { IsoDate } from "@chagok/contracts";

export type QuickEntryType = "sale" | "expense" | "stock";

type OpenOptions = {
  /** 입력할 영업일. 생략하면 폼이 오늘(`useBusinessDate`)로 시작해요 */
  date?: IsoDate;
  /** 재고 조정할 품목 (재고 화면 행에서 열 때). 있으면 품목 선택 단계를 건너뛰어요 */
  itemId?: string;
};

type QuickEntryState = {
  /** QUICK-ENTRY 2의 `open`. 같은 이름의 `open()` 액션과 겹쳐서 `isOpen`으로 써요 */
  isOpen: boolean;
  /** 입력 종류. `null`이면 1단계(종류 선택)예요 */
  type: QuickEntryType | null;
  /** 사용자가 정해서 열었을 때의 영업일. `null`이면 오늘 (오늘은 상태로 저장하지 않아요, STATE 2) */
  date: IsoDate | null;
  itemId: string | null;
  /** 마지막으로 저장한 지출 카테고리 (다음 지출 폼의 기본값, FR-EXP-01). 시트를 닫아도 남아요 */
  lastExpenseCategoryId: string | null;
  /** 종류를 미리 정해서 열렸으면 2단계에서 "이전"으로 돌아갈 곳이 없어요 */
  canGoBack: boolean;
  /** 종류 없이 열면 1단계부터, 종류를 주면 그 폼으로 바로 가요 */
  open: (type?: QuickEntryType, options?: OpenOptions) => void;
  /** 1단계에서 종류를 골라요 */
  selectType: (type: QuickEntryType) => void;
  /** 2단계 → 1단계 */
  back: () => void;
  close: () => void;
  setLastExpenseCategoryId: (categoryId: string) => void;
};

/**
 * ＋입력 시트의 UI 상태 (STATE 4). 서버 데이터는 두지 않아요. 시트 본체는 `QuickEntrySheet`예요.
 * `close()`는 시트 상태만 초기화하고 `lastExpenseCategoryId`는 남겨요.
 */
export const useQuickEntryStore = create<QuickEntryState>()((set) => ({
  isOpen: false,
  type: null,
  date: null,
  itemId: null,
  lastExpenseCategoryId: null,
  canGoBack: false,
  open: (type, options) =>
    set({
      isOpen: true,
      type: type ?? null,
      date: options?.date ?? null,
      itemId: options?.itemId ?? null,
      canGoBack: type === undefined,
    }),
  selectType: (type) => set({ type }),
  back: () => set({ type: null, itemId: null }),
  close: () => set({ isOpen: false, type: null, date: null, itemId: null, canGoBack: false }),
  setLastExpenseCategoryId: (categoryId) => set({ lastExpenseCategoryId: categoryId }),
}));
