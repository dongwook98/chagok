"use client";

import type { IsoDate } from "@chagok/contracts";

import { QUICK } from "@/shared/config";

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
 * ＋입력 시트 2단계-B 슬롯: 지출 입력 폼. **지금은 자리표시 스텁이에요** — 지출 슬라이스가 실제 폼으로 바꿔요.
 * props 계약은 `docs/screens/QUICK-ENTRY.md`의 "슬롯 계약"이에요. 레이아웃 약속은 `AddSaleForm`과 같아요
 * (루트 `flex min-h-0 flex-1 flex-col`, 하단 고정 영역 `shrink-0 px-5 pb-5`).
 */
export function AddExpenseForm(props: AddExpenseFormProps) {
  void props;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="px-5 py-10 text-center text-body text-text-sub">{QUICK.placeholder}</p>
    </div>
  );
}
