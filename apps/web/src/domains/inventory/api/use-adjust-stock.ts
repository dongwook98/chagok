import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { InventoryItemList } from "@chagok/contracts";
import { INVENTORY_UNIT_LABELS, InventoryItemSchema } from "@chagok/contracts";

import {
  ACTIVITIES_QUERY_KEY,
  apiFetch,
  DASHBOARD_QUERY_KEY,
  getErrorMessage,
  invalidateKeys,
} from "@/shared/api";
import { TOAST } from "@/shared/config";
import { formatQuantity } from "@/shared/lib";
import { toast } from "@/shared/ui";

import { applyStockAdjustment } from "../model/apply-adjust";
import { inventoryKeys } from "./inventory.queries";

/**
 * 재고 조정 (`POST /inventory-items/:id/adjustments`). `mutate({ delta })`, `delta`는 0이 아닌 +/- 증감량.
 * 낙관적 업데이트(QUERY 4)의 다섯 단계를 그대로 해요: 조회 취소 → 스냅샷 → 즉시 반영 → 실패 시 롤백 → `onSettled` 무효화.
 * - 같은 품목의 연속 탭은 `scope: { id: "stock-<itemId>" }`로 순서대로 보내요. 그래서 품목마다 훅을 불러요 (`itemId` 인자).
 * - 실패(`INSUFFICIENT_STOCK` 등)는 롤백하고 오류 토스트(`ERR.*`)를 띄워요. 사용자가 입력한 값을 조용히 버리지 않아요.
 * - 성공 토스트는 `id`가 같아서 연속 탭에서는 마지막 것만 남아요.
 * - 대시보드·운영 기록은 서버가 계산하는 값이라 낙관적으로 고치지 않고 무효화만 해요.
 */
export function useAdjustStock(itemId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: `stock-${itemId}` },
    mutationFn: ({ delta }: { delta: number }) =>
      apiFetch(`/inventory-items/${itemId}/adjustments`, InventoryItemSchema, {
        method: "POST",
        body: { delta },
      }),
    onMutate: async ({ delta }) => {
      await queryClient.cancelQueries({ queryKey: inventoryKeys.all });
      const previous = queryClient.getQueriesData<InventoryItemList>({
        queryKey: inventoryKeys.all,
      });
      queryClient.setQueriesData<InventoryItemList>(
        { queryKey: inventoryKeys.all },
        (old) => old && applyStockAdjustment(old, { itemId, delta }),
      );
      return { previous };
    },
    onError: (error, _input, context) => {
      context?.previous.forEach(([key, data]) => queryClient.setQueryData(key, data));
      toast.error(getErrorMessage(error));
    },
    onSuccess: (item, { delta }) => {
      const amount = formatQuantity(Math.abs(delta), INVENTORY_UNIT_LABELS[item.unit]);
      toast.success(
        delta > 0
          ? TOAST.stock.increased(item.name, amount)
          : TOAST.stock.decreased(item.name, amount),
        { id: `stock-${itemId}` },
      );
    },
    onSettled: () =>
      invalidateKeys(queryClient, [inventoryKeys.all, DASHBOARD_QUERY_KEY, ACTIVITIES_QUERY_KEY]),
  });
}
