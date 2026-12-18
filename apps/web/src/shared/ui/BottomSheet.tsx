"use client";

import { ModalPanel, type ModalPanelProps } from "./ModalPanel";

export type BottomSheetProps = Omit<ModalPanelProps, "variant">;

/**
 * 모바일(<768) 바텀시트: 상단 radius `sheet`, `shadow-overlay`, 드래그 핸들(시각용), 배경 딤, 하단 safe-area.
 * 높이는 내용만큼(최대 화면 높이 − 16px)이고 넘치면 본문만 스크롤해요. 닫기: X·딤 클릭·Esc → `onClose` 요청.
 * 768 이상에서는 같은 내용을 `Dialog`로 보여줘요 — 둘을 가르는 일은 `Sheet`가 해요.
 */
export function BottomSheet(props: BottomSheetProps) {
  return <ModalPanel {...props} variant="sheet" />;
}
