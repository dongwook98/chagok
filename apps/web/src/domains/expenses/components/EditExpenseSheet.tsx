"use client";

import { useState } from "react";

import type { Expense } from "@chagok/contracts";

import { BTN, CONFIRM } from "@/shared/config";
import { ConfirmDialog, Sheet } from "@/shared/ui";

import { EditExpenseForm } from "./EditExpenseForm";

type EditExpenseSheetProps = {
  /** 수정할 지출. `null`이면 닫혀 있어요 */
  expense: Expense | null;
  onClose: () => void;
};

/**
 * 지출 수정 시트 (모바일 `BottomSheet` + 키패드 / ≥768 `Dialog`, EXPENSES 5).
 * 입력값이 바뀐 채로 닫으려 하면 `CONFIRM.discardSheet`로 물어요 (INPUT-UX 4).
 */
export function EditExpenseSheet({ expense, onClose }: EditExpenseSheetProps) {
  const [dirty, setDirty] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const close = () => {
    setDirty(false);
    setConfirming(false);
    onClose();
  };
  const requestClose = () => (dirty ? setConfirming(true) : close());

  return (
    <>
      <Sheet open={expense !== null} onClose={requestClose} title="지출 수정" body="fill">
        {expense ? (
          <EditExpenseForm
            key={expense.id}
            expense={expense}
            onDone={close}
            onCancel={requestClose}
            onDirtyChange={setDirty}
          />
        ) : null}
      </Sheet>
      <ConfirmDialog
        open={confirming}
        title={CONFIRM.discardSheet.title}
        description={CONFIRM.discardSheet.description}
        confirmLabel={BTN.close}
        cancelLabel={BTN.keepEditing}
        tone="primary"
        onConfirm={close}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
