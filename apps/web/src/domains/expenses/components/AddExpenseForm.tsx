"use client";

import type { IsoDate } from "@chagok/contracts";

import { useAddExpense } from "../api/use-add-expense";
import { toCreateInput } from "../model/expense-form";
import { ExpenseForm } from "./ExpenseForm";

export type AddExpenseFormProps = {
  /** 처음 보여줄 영업일 (`YYYY-MM-DD`). 폼 안의 날짜 필드가 이후 값을 가져요 */
  date: IsoDate;
  /** 처음 선택할 카테고리 = 마지막으로 쓴 카테고리 (FR-EXP-01). `null`이거나 보관돼서 목록에 없으면 첫 카테고리 */
  defaultCategoryId: string | null;
  /** 저장 성공 후 불러요. `saved.categoryId`로 쉘이 "마지막 사용 카테고리"를 기억해요. 시트 닫기는 쉘이 해요 */
  onDone: (saved: { categoryId: string }) => void;
  /** 데스크탑 Dialog의 "취소" 버튼용. 닫기 요청이라 입력값이 있으면 쉘이 확인을 물어요 */
  onCancel?: () => void;
  /** 입력값이 기본값에서 바뀌었는지(RHF `formState.isDirty`). 기본 카테고리·오늘 날짜는 dirty가 아니에요 */
  onDirtyChange?: (isDirty: boolean) => void;
};

/**
 * ＋입력 시트 2단계-B 슬롯: 지출 입력 폼 (QUICK-ENTRY "슬롯 계약").
 * 성공하면 `useAddExpense`가 토스트·무효화를 하고, 이 폼은 `onDone({ categoryId })`로 알려요.
 */
export function AddExpenseForm({
  date,
  defaultCategoryId,
  onDone,
  onCancel,
  onDirtyChange,
}: AddExpenseFormProps) {
  const addExpense = useAddExpense();
  return (
    <ExpenseForm
      defaultValues={{ businessDate: date, categoryId: "", amount: 0, memo: "" }}
      preferredCategoryId={defaultCategoryId}
      onCancel={onCancel}
      onDirtyChange={onDirtyChange}
      onSave={async (values) => {
        const saved = await addExpense.mutateAsync(toCreateInput(values));
        onDirtyChange?.(false);
        onDone({ categoryId: saved.categoryId });
      }}
    />
  );
}
