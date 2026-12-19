"use client";

import { useQuery } from "@tanstack/react-query";
import { Lock, Trash2 } from "lucide-react";
import { useState } from "react";

import type { Expense } from "@chagok/contracts";

import { closingQueries } from "@/domains/closing";
import { BTN, CONFIRM, LABEL } from "@/shared/config";
import { Badge, Button, ConfirmDialog } from "@/shared/ui";

import { useDeleteExpense } from "../api/use-delete-expense";
import { useUpdateExpense } from "../api/use-update-expense";
import { formValuesFromExpense, toUpdateInput } from "../model/expense-form";
import { ExpenseForm } from "./ExpenseForm";

type EditExpenseFormProps = {
  expense: Expense;
  /** 저장·삭제가 끝났을 때. 시트 닫기는 부르는 쪽이 해요 */
  onDone: () => void;
  onCancel?: () => void;
  onDirtyChange?: (isDirty: boolean) => void;
};

/**
 * 지출 수정 폼 (EXPENSES 5). 원래 날짜가 마감됐으면 읽기 전용: "마감했어요" 배지 + `ERR.DAY_CLOSED` 안내,
 * 저장·삭제 비활성. 보관된 카테고리는 선택된 채로 보이지만 새로 고를 수 없어요 (FR-EXP-04).
 * 삭제는 `CONFIRM.deleteExpense` 확인 뒤에만 해요.
 */
export function EditExpenseForm({
  expense,
  onDone,
  onCancel,
  onDirtyChange,
}: EditExpenseFormProps) {
  const updateExpense = useUpdateExpense();
  const deleteExpense = useDeleteExpense();
  const [confirming, setConfirming] = useState(false);
  const originalClosing = useQuery(closingQueries.status(expense.businessDate));
  const isClosed = originalClosing.data?.status === "closed";
  // 마감 여부를 확인하기 전에는 잠가 둬요 (확인 전에 삭제·저장이 나가지 않게)
  const readOnly = isClosed || originalClosing.isPending;

  function remove() {
    deleteExpense.mutate(expense.id, {
      onSuccess: () => {
        setConfirming(false);
        onDirtyChange?.(false);
        onDone();
      },
      onError: () => setConfirming(false),
    });
  }

  return (
    <>
      <ExpenseForm
        defaultValues={formValuesFromExpense(expense)}
        preferredCategoryId={expense.categoryId}
        archivedCategory={{ id: expense.categoryId, name: expense.categoryName }}
        readOnly={readOnly}
        busy={deleteExpense.isPending}
        onCancel={onCancel}
        onDirtyChange={onDirtyChange}
        header={
          isClosed ? (
            <Badge tone="primary" className="self-start">
              <Lock className="size-3.5" aria-hidden="true" />
              {LABEL.closing.closed}
            </Badge>
          ) : null
        }
        onSave={async (values) => {
          const input = toUpdateInput(expense, values);
          if (input) await updateExpense.mutateAsync({ id: expense.id, input });
          onDirtyChange?.(false);
          onDone();
        }}
        secondaryAction={
          <Button
            variant="danger"
            size="lg"
            disabled={readOnly || updateExpense.isPending}
            loading={deleteExpense.isPending}
            onClick={() => setConfirming(true)}
          >
            <Trash2 className="size-5" aria-hidden="true" />
            {BTN.delete}
          </Button>
        }
      />
      <ConfirmDialog
        open={confirming}
        title={CONFIRM.deleteExpense.title}
        description={CONFIRM.deleteExpense.description}
        confirmLabel={BTN.delete}
        loading={deleteExpense.isPending}
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
