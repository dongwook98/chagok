"use client";

import { useQuery } from "@tanstack/react-query";
import { Lock, Trash2 } from "lucide-react";
import { useState } from "react";

import type { SalesEntry } from "@chagok/contracts";

import { closingQueries, isDayClosedError } from "@/domains/closing";
import { ApiError } from "@/shared/api";
import { BTN, CONFIRM, LABEL } from "@/shared/config";
import { Badge, Button, ConfirmDialog } from "@/shared/ui";

import { useDeleteSale } from "../api/use-delete-sale";
import { useUpdateSale } from "../api/use-update-sale";
import { DayClosedNotice } from "./DayClosedNotice";
import { SaleForm } from "./SaleForm";

type EditSaleFormProps = {
  sale: SalesEntry;
  /** 저장·삭제 성공 후 불러요. 시트를 닫는 건 부르는 쪽이에요 */
  onDone: () => void;
  onCancel?: () => void;
  onDirtyChange?: (isDirty: boolean) => void;
};

/**
 * 매출 수정 폼 (SALES 4·5). 필드·규칙은 입력 폼과 같고, 하단에 "삭제"가 있어요.
 * 원래 날짜가 마감됐으면 읽기 전용: "마감했어요" 배지 + `ERR.DAY_CLOSED` + 저장·삭제 비활성.
 * 열어 둔 사이 마감돼서 서버가 `DAY_CLOSED`를 돌려줘도 같은 상태가 돼요 (훅이 마감 캐시를 다시 받아요).
 */
export function EditSaleForm({ sale, onDone, onCancel, onDirtyChange }: EditSaleFormProps) {
  const updateSale = useUpdateSale();
  const deleteSale = useDeleteSale();
  const [confirming, setConfirming] = useState(false);
  const original = useQuery(closingQueries.status(sale.businessDate));
  const closed =
    original.data?.status === "closed" ||
    (isDayClosedError(deleteSale.error) && original.isFetching);
  // 마감 여부를 모르는 동안에도 입력을 막아요 (마감한 날에 값을 바꿔 놓고 읽기 전용이 되지 않게)
  const locked = closed || original.isPending;

  return (
    <>
      <SaleForm
        defaultValues={{
          businessDate: sale.businessDate,
          card: sale.card,
          cash: sale.cash,
          transfer: sale.transfer,
          delivery: sale.delivery,
          memo: sale.memo ?? "",
        }}
        locked={locked}
        onSave={async (input) => {
          await updateSale.mutateAsync({
            id: sale.id,
            input: { ...input, memo: input.memo || null },
          });
          onDirtyChange?.(false);
          onDone();
        }}
        onCancel={onCancel}
        onDirtyChange={onDirtyChange}
        header={
          closed ? (
            <div className="flex flex-col gap-2">
              <Badge tone="primary" className="self-start">
                <Lock className="size-3.5" aria-hidden="true" />
                {LABEL.closing.closed}
              </Badge>
              <DayClosedNotice onNavigate={() => onCancel?.()} />
            </div>
          ) : null
        }
        extraActions={
          <Button
            variant="danger"
            size="lg"
            aria-label={BTN.delete}
            disabled={locked}
            onClick={() => setConfirming(true)}
          >
            <Trash2 className="size-5" aria-hidden="true" />
            <span className="max-md:sr-only">{BTN.delete}</span>
          </Button>
        }
      />
      <ConfirmDialog
        open={confirming}
        title={CONFIRM.deleteSale.title}
        description={CONFIRM.deleteSale.description}
        confirmLabel={BTN.delete}
        loading={deleteSale.isPending}
        onConfirm={() =>
          deleteSale.mutate(sale.id, {
            onSuccess: () => {
              setConfirming(false);
              onDirtyChange?.(false);
              onDone();
            },
            onError: (error) => {
              setConfirming(false);
              // 다른 기기에서 이미 지웠으면 시트를 닫아요 (목록도 새로 받아요)
              if (error instanceof ApiError && error.code === "NOT_FOUND") onDone();
            },
          })
        }
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}
