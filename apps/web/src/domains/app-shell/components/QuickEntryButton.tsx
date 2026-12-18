"use client";

import { Button, type ButtonProps } from "@/shared/ui";

import { type QuickEntryType, useQuickEntryStore } from "../model/quick-entry.store";

type QuickEntryButtonProps = Omit<ButtonProps, "onClick" | "type"> & {
  /** 1단계를 건너뛰고 바로 열 폼 */
  entry: QuickEntryType;
};

/**
 * ＋입력 시트를 정해진 종류로 여는 버튼 (QUICK-ENTRY 2 "화면 내 액션").
 * `sales`·`expenses`는 `app-shell`을 가져올 수 없어서, 라우트(`page.tsx`)가 이 버튼을 화면에 슬롯으로 넘겨요.
 */
export function QuickEntryButton({ entry, ...props }: QuickEntryButtonProps) {
  const open = useQuickEntryStore((s) => s.open);
  return <Button aria-haspopup="dialog" onClick={() => open(entry)} {...props} />;
}
