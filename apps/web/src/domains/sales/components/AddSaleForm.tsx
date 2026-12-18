"use client";

import type { IsoDate } from "@chagok/contracts";

import { QUICK } from "@/shared/config";

export type AddSaleFormProps = {
  /** 처음 보여줄 영업일 (`YYYY-MM-DD`). 폼 안의 날짜 필드가 이후 값을 가져요 */
  date: IsoDate;
  /** 저장 성공 후 불러요. 시트를 닫는 건 부르는 쪽(`QuickEntrySheet`)이 해요 (폼은 시트를 직접 열고 닫지 않아요) */
  onDone: () => void;
  /** 데스크탑 Dialog의 "취소" 버튼용. 닫기 요청이라 입력값이 있으면 쉘이 확인을 물어요 */
  onCancel?: () => void;
  /** 입력값이 기본값에서 바뀌었는지(RHF `formState.isDirty`). 닫기·이전 확인(`CONFIRM.discardSheet`)에 써요 */
  onDirtyChange?: (isDirty: boolean) => void;
};

/**
 * ＋입력 시트 2단계-A 슬롯: 매출 입력 폼. **지금은 자리표시 스텁이에요** — 매출 슬라이스가 실제 폼으로 바꿔요.
 * props 계약은 `docs/screens/QUICK-ENTRY.md`의 "슬롯 계약"이에요 (바꾸려면 문서를 먼저 고쳐요).
 *
 * 레이아웃 약속: 루트는 `flex min-h-0 flex-1 flex-col`. 스크롤 영역은 `flex-1 overflow-y-auto px-5`,
 * 키패드·저장 버튼은 `shrink-0 px-5 pb-5`로 아래에 고정해요 (`shared/ui` `BottomSheet`의 `body="fill"`).
 * 제목("매출 입력")·닫기·이전 버튼은 쉘 헤더가 그려요.
 */
export function AddSaleForm(props: AddSaleFormProps) {
  void props;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="px-5 py-10 text-center text-body text-text-sub">{QUICK.placeholder}</p>
    </div>
  );
}
