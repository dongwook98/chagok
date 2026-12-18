"use client";

import { Button, type ButtonProps } from "@/shared/ui";

import { type QuickEntryType, useQuickEntryStore } from "../model/quick-entry.store";

type QuickEntryButtonProps = Omit<ButtonProps, "type" | "onClick"> & {
  /** 열 입력 종류. 1단계(종류 선택)를 건너뛰고 해당 폼으로 바로 가요 */
  type: QuickEntryType;
};

/**
 * 화면 안의 입력 CTA (매출·지출 화면 헤더, 빈 상태 액션). ＋입력 시트를 종류를 정해서 열어요 (QUICK-ENTRY 2).
 * 다른 도메인은 app-shell을 import할 수 없어서, 라우트(`page.tsx`)가 이 버튼을 화면의 ReactNode 슬롯으로 넘겨요.
 * 시트를 닫으면 포커스가 이 버튼으로 돌아와요 (`ModalPanel`).
 */
export function QuickEntryButton({ type, ...props }: QuickEntryButtonProps) {
  const open = useQuickEntryStore((s) => s.open);
  return <Button aria-haspopup="dialog" {...props} onClick={() => open(type)} />;
}
