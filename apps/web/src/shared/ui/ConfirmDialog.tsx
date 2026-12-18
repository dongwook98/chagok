"use client";

import { useRef } from "react";

import { BTN } from "../config";
import { Button } from "./Button";
import { Dialog } from "./Dialog";

type ConfirmDialogProps = {
  open: boolean;
  /** 질문 형태의 제목 (`CONFIRM.*.title`) */
  title: string;
  /** 결과 설명 (`CONFIRM.*.description`) */
  description: string;
  /** 구체적인 동사 ("삭제", "다시 열기", "닫기") */
  confirmLabel: string;
  /** 기본 "취소". 입력 시트를 닫을 때는 "계속 입력" */
  cancelLabel?: string;
  /** 삭제처럼 되돌릴 수 없는 동작만 `danger` */
  tone?: "danger" | "primary";
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * 확인 다이얼로그 (`role="alertdialog"`, UX-WRITING 9). 기본 포커스는 "취소"예요.
 * Esc·딤 클릭은 취소와 같고, 위에 겹쳐 열려도 Esc는 이 다이얼로그만 닫아요.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = BTN.cancel,
  tone = "danger",
  loading,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      open={open}
      onClose={loading ? () => undefined : onCancel}
      title={title}
      role="alertdialog"
      hideCloseButton
      initialFocusRef={cancelRef}
      footer={
        <div className="flex gap-2">
          <Button
            ref={cancelRef}
            variant="secondary"
            className="flex-1"
            onClick={onCancel}
            disabled={loading}
          >
            {cancelLabel}
          </Button>
          <Button variant={tone} className="flex-1" onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <p className="text-body text-text-sub">{description}</p>
    </Dialog>
  );
}
