import { create } from "zustand";

export type QuickEntryKind = "sale" | "expense" | "stock";

type QuickEntryState = {
  isOpen: boolean;
  /** 시작할 입력 종류. `null`이면 1단계(종류 선택)부터 시작해요 */
  kind: QuickEntryKind | null;
  open: (kind?: QuickEntryKind) => void;
  close: () => void;
};

/**
 * ＋입력 시트의 열림 상태 (UI 상태만, STATE 4). 시트 본체는 다음 슬라이스에서 만들어요.
 * 지금은 열림 상태만 바뀌고 화면에 시트는 아직 없어요.
 */
export const useQuickEntryStore = create<QuickEntryState>()((set) => ({
  isOpen: false,
  kind: null,
  open: (kind) => set({ isOpen: true, kind: kind ?? null }),
  close: () => set({ isOpen: false, kind: null }),
}));
