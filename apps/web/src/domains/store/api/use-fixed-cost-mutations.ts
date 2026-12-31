import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { CreateFixedCostInput, UpdateFixedCostInput } from "@chagok/contracts";
import { EmptyResponseSchema, FixedCostSchema } from "@chagok/contracts";

import { ApiError, apiFetch, getErrorMessage, invalidateKeys } from "@/shared/api";
import { TOAST } from "@/shared/config";
import { toast } from "@/shared/ui";

import { fixedCostKeys } from "./fixed-costs.queries";

/** ARCHITECTURE 5.2: 고정비 추가·수정·삭제는 `fixed-costs`만 무효화해요 (지출·대시보드에 영향이 없어요) */
function useInvalidateFixedCosts() {
  const queryClient = useQueryClient();
  return () => invalidateKeys(queryClient, [fixedCostKeys.all]);
}

/** 고정비 추가 (`POST /fixed-costs`). 검증 오류의 `details`는 호출하는 폼이 필드에 보여줘요 (오류 토스트 없음) */
export function useAddFixedCost() {
  const invalidate = useInvalidateFixedCosts();
  return useMutation({
    mutationFn: (input: CreateFixedCostInput) =>
      apiFetch("/fixed-costs", FixedCostSchema, { method: "POST", body: input }),
    onSuccess: () => {
      toast.success(TOAST.fixedCost.created);
      return invalidate();
    },
  });
}

/**
 * 고정비 수정 (`PATCH`). `mutate({ id, input })`에는 바꾼 필드만 담아요.
 * 다른 기기에서 이미 지운 항목(`NOT_FOUND`)이면 토스트로 알리고 목록을 새로고침해요. 다른 오류는 폼이 보여줘요
 */
export function useUpdateFixedCost() {
  const invalidate = useInvalidateFixedCosts();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateFixedCostInput }) =>
      apiFetch(`/fixed-costs/${id}`, FixedCostSchema, { method: "PATCH", body: input }),
    onSuccess: () => {
      toast.success(TOAST.fixedCost.updated);
      return invalidate();
    },
    onError: (error) => {
      if (!(error instanceof ApiError) || error.code !== "NOT_FOUND") return;
      toast.error(getErrorMessage(error));
      return invalidate();
    },
  });
}

/** 고정비 삭제 = 보관 (`DELETE`, 204). 확인(`CONFIRM.deleteFixedCost`)은 호출하는 쪽이 해요. 실패하면 토스트와 목록 새로고침 */
export function useDeleteFixedCost() {
  const invalidate = useInvalidateFixedCosts();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/fixed-costs/${id}`, EmptyResponseSchema, { method: "DELETE" }),
    onSuccess: () => {
      toast.success(TOAST.fixedCost.deleted);
      return invalidate();
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
      return invalidate();
    },
  });
}
