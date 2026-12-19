"use client";

import { useQuery } from "@tanstack/react-query";

import type { IsoDate } from "@chagok/contracts";

import { SALES } from "@/shared/config";
import { formatMonthDay, formatWon, useBusinessDate } from "@/shared/lib";

import { salesQueries } from "../api/sales.queries";
import { useAddSale } from "../api/use-add-sale";
import { SaleForm } from "./SaleForm";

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
 * ＋입력 시트 2단계-A 슬롯: 매출 입력 폼 (QUICK-ENTRY). props 계약은 QUICK-ENTRY.md "슬롯 계약"이에요.
 * 저장 성공 → `TOAST.sale.created`(훅) → `onDone()`. 실패하면 시트를 유지하고 값을 그대로 둬요.
 */
export function AddSaleForm({ date, onDone, onCancel, onDirtyChange }: AddSaleFormProps) {
  const addSale = useAddSale();
  return (
    <SaleForm
      defaultValues={{ businessDate: date, card: 0, cash: 0, transfer: 0, delivery: 0, memo: "" }}
      onSave={async (input) => {
        await addSale.mutateAsync({ ...input, memo: input.memo || null });
        onDirtyChange?.(false);
        onDone();
      }}
      onCancel={onCancel}
      onDirtyChange={onDirtyChange}
      renderDaySummary={(selected) => <DaySoFar date={selected} />}
    />
  );
}

/** "오늘 지금까지 482,000원" / "12월 17일은 410,000원" — 서버 요약값 (`GET /sales/summary`) */
function DaySoFar({ date }: { date: IsoDate }) {
  const today = useBusinessDate();
  const { data } = useQuery(salesQueries.summary(date));
  if (!data) return <p className="h-5" aria-hidden="true" />;
  const amount = formatWon(data.total);
  return (
    <p className="num h-5 text-caption text-text-sub">
      {date === today
        ? SALES.form.todaySoFar(amount)
        : SALES.form.daySoFar(formatMonthDay(date), amount)}
    </p>
  );
}
