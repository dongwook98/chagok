"use client";

import { useState } from "react";

import type { SalesEntry } from "@chagok/contracts";

import { BTN, CONFIRM, SALES } from "@/shared/config";
import { ConfirmDialog, Sheet } from "@/shared/ui";

import { EditSaleForm } from "./EditSaleForm";

type EditSaleSheetProps = {
  /** 수정할 매출. `null`이면 닫혀 있어요 */
  sale: SalesEntry | null;
  onClose: () => void;
};

/** "매출 수정" 시트 (모바일 바텀시트, ≥768 다이얼로그). 입력값이 바뀌었으면 닫기 전에 확인해요 (INPUT-UX 4) */
export function EditSaleSheet({ sale, onClose }: EditSaleSheetProps) {
  const [dirty, setDirty] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const finish = () => {
    setDirty(false);
    setConfirming(false);
    onClose();
  };
  const requestClose = () => (dirty ? setConfirming(true) : finish());

  return (
    <>
      <Sheet open={sale !== null} onClose={requestClose} title={SALES.editTitle} body="fill">
        {sale ? (
          <EditSaleForm
            key={sale.id}
            sale={sale}
            onDone={finish}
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
        onConfirm={finish}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
