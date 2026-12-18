"use client";

import { ModalPanel, type ModalPanelProps } from "./ModalPanel";

export type DialogProps = Omit<ModalPanelProps, "variant">;

/** 데스크탑(≥768) 중앙 다이얼로그, 폭 480px, `rounded-sheet`, `shadow-overlay`. 접근성·props는 `BottomSheet`와 같아요 */
export function Dialog(props: DialogProps) {
  return <ModalPanel {...props} variant="dialog" />;
}
