"use client";

import { QUICK } from "@/shared/config";

export type AdjustStockFormProps = {
  /** 재고 화면 행에서 열었을 때의 품목. 있으면 품목 선택 단계를 건너뛰어요 (QUICK-ENTRY 2단계-C 3번) */
  itemId?: string;
  /** 저장 성공 후 불러요. 시트 닫기는 쉘이 해요 */
  onDone: () => void;
  /** 데스크탑 Dialog의 "취소" 버튼용. 닫기 요청이라 입력값이 있으면 쉘이 확인을 물어요 */
  onCancel?: () => void;
  /** 입력값이 기본값에서 바뀌었는지(품목을 골랐거나 수량을 입력했는지). 닫기·이전 확인에 써요 */
  onDirtyChange?: (isDirty: boolean) => void;
};

/**
 * ＋입력 시트 2단계-C 슬롯: 재고 조정 폼 (품목 선택 → 방향·수량 → 저장). **지금은 자리표시 스텁이에요** —
 * 재고 슬라이스가 실제 폼으로 바꿔요. props 계약은 `docs/screens/QUICK-ENTRY.md`의 "슬롯 계약"이에요.
 * 레이아웃 약속은 `AddSaleForm`과 같아요 (루트 `flex min-h-0 flex-1 flex-col`, 하단 고정 영역 `shrink-0 px-5 pb-5`).
 * 날짜는 없어요 — 재고는 마감과 무관해요.
 */
export function AdjustStockForm(props: AdjustStockFormProps) {
  void props;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="px-5 py-10 text-center text-body text-text-sub">{QUICK.placeholder}</p>
    </div>
  );
}
