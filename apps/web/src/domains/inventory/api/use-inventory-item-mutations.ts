import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { CreateInventoryItemInput, UpdateInventoryItemInput } from "@chagok/contracts";
import { EmptyResponseSchema, InventoryItemSchema } from "@chagok/contracts";

import {
  ACTIVITIES_QUERY_KEY,
  apiFetch,
  DASHBOARD_QUERY_KEY,
  getErrorMessage,
  invalidateKeys,
} from "@/shared/api";
import { TOAST } from "@/shared/config";
import { toast } from "@/shared/ui";

import { inventoryKeys } from "./inventory.queries";

/** ARCHITECTURE 5.2: 품목 추가·수정·보관은 `inventory-items` `dashboard` `activities`를 무효화해요 */
function useInvalidateAfterItemChange() {
  const queryClient = useQueryClient();
  return () =>
    invalidateKeys(queryClient, [inventoryKeys.all, DASHBOARD_QUERY_KEY, ACTIVITIES_QUERY_KEY]);
}

/** 품목 추가 (`POST /inventory-items`). 서버가 id를 정하므로 낙관적으로 하지 않아요 (저장 버튼 로딩). 오류는 폼이 보여줘요 */
export function useAddInventoryItem() {
  const invalidate = useInvalidateAfterItemChange();
  return useMutation({
    mutationFn: (input: CreateInventoryItemInput) =>
      apiFetch("/inventory-items", InventoryItemSchema, { method: "POST", body: input }),
    onSuccess: () => {
      toast.success(TOAST.item.created);
      return invalidate();
    },
  });
}

/** 품목 수정 (`PATCH`). `mutate({ id, input })` — 이름·단위·최소 수량만 (수량은 조정으로만). 오류는 폼이 보여줘요 */
export function useUpdateInventoryItem() {
  const invalidate = useInvalidateAfterItemChange();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateInventoryItemInput }) =>
      apiFetch(`/inventory-items/${id}`, InventoryItemSchema, { method: "PATCH", body: input }),
    onSuccess: () => {
      toast.success(TOAST.item.updated);
      return invalidate();
    },
  });
}

/** 품목 삭제 = 보관 (`DELETE`, 204). `mutate(id)`. 확인(`CONFIRM.deleteItem`)은 호출하는 쪽이 해요 */
export function useDeleteInventoryItem() {
  const invalidate = useInvalidateAfterItemChange();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/inventory-items/${id}`, EmptyResponseSchema, { method: "DELETE" }),
    onSuccess: () => {
      toast.success(TOAST.item.deleted);
      return invalidate();
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
      return invalidate();
    },
  });
}
