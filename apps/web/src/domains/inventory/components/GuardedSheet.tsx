"use client";

import { type ReactNode, useState } from "react";

import { BTN, CONFIRM } from "@/shared/config";
import { ConfirmDialog, Sheet } from "@/shared/ui";

export type SheetControls = {
  /** 폼이 기본값에서 바뀌었는지 알려줘요 (닫기 확인) */
  setDirty: (isDirty: boolean) => void;
  /** 저장·삭제 중이면 닫기를 막아요 */
  setBusy: (isBusy: boolean) => void;
  /** 닫기 요청 (데스크탑 "취소" 버튼). dirty면 확인을 먼저 물어요 */
  requestClose: () => void;
};

type GuardedSheetProps = {
  open: boolean;
  title: string;
  /** 실제로 닫아요 (확인을 거친 뒤 또는 저장 성공 후) */
  onClose: () => void;
  /** 바깥에서 아는 저장 중 상태 (예: 재고 조정 mutation 진행 중). `setBusy`와 같이 닫기를 막아요 */
  busy?: boolean;
  children: (controls: SheetControls) => ReactNode;
};

/**
 * 재고 화면의 입력 시트 (모바일 `BottomSheet` / ≥768 `Dialog`, `body="fill"`).
 * 입력값이 있으면 닫기 전에 `CONFIRM.discardSheet`("계속 입력" / "닫기")를 물어요 (INPUT-UX 4). ＋입력 시트 쉘과 같은 규칙이에요.
 */
export function GuardedSheet({ open, title, onClose, busy = false, children }: GuardedSheetProps) {
  const [isDirty, setDirty] = useState(false);
  const [isBusy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  function close() {
    setDirty(false);
    setBusy(false);
    setConfirming(false);
    onClose();
  }

  function requestClose() {
    if (isBusy || busy) return;
    if (isDirty) setConfirming(true);
    else close();
  }

  return (
    <>
      <Sheet open={open} onClose={requestClose} title={title} body="fill">
        {children({ setDirty, setBusy, requestClose })}
      </Sheet>
      <ConfirmDialog
        open={open && confirming}
        title={CONFIRM.discardSheet.title}
        description={CONFIRM.discardSheet.description}
        confirmLabel={BTN.close}
        tone="primary"
        cancelLabel={BTN.keepEditing}
        onConfirm={close}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
