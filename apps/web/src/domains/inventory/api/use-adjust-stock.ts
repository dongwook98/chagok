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
 * 낙관적 업데이트(QUERY 4)를 해요: 조회 취소 → 즉시 반영 → 실패 시 되돌리기 → 마지막 요청이 끝나면 무효화.
 * - 같은 품목의 연속 탭은 `scope`로 서버에는 순서대로 가지만 `onMutate`는 바로 실행돼요. 그래서
 *   (1) 실패하면 스냅샷 전체가 아니라 **이 탭의 `delta`만** 되돌려요 (뒤 탭의 낙관적 값을 지우지 않아요).
 *   (2) `onSettled`는 `mutationKey`로 센 진행 중 요청이 이 요청 하나뿐일 때만 무효화해요
 *       (아직 줄 선 탭의 낙관적 값을 서버의 중간 값이 덮어쓰지 않게).
 * - 실패(`INSUFFICIENT_STOCK` 등)는 오류 토스트(`ERR.*`)를 띄워요. 사용자가 입력한 값을 조용히 버리지 않아요.
 * - 성공 토스트는 `id`가 같아서 연속 탭에서는 마지막 것만 남아요.
 * - 대시보드·운영 기록은 서버가 계산하는 값이라 낙관적으로 고치지 않고 무효화만 해요.
 * - 부족 목록(`lowStock: true`) 캐시는 더 이상 부족하지 않은 품목만 빼요. 새로 부족해진 품목은 재조회가 채워요.
 */
export function useAdjustStock(itemId: string) {
  const queryClient = useQueryClient();
  const mutationKey = ["stock-adjust", itemId] as const;
  const applyToCaches = (delta: number) => {
    for (const [key, data] of queryClient.getQueriesData<InventoryItemList>({
      queryKey: inventoryKeys.all,
    })) {
      if (!data) continue;
      const params = key[1];
      const lowOnly =
        typeof params === "object" && params !== null && "lowStock" in params
          ? params.lowStock === true
          : false;
      queryClient.setQueryData<InventoryItemList>(
        key,
        applyStockAdjustment(data, { itemId, delta, lowOnly }),
      );
    }
  };
  return useMutation({
    mutationKey,
    scope: { id: `stock-${itemId}` },
    mutationFn: ({ delta }: { delta: number }) =>
      apiFetch(`/inventory-items/${itemId}/adjustments`, InventoryItemSchema, {
        method: "POST",
        body: { delta },
      }),
    onMutate: async ({ delta }) => {
      await queryClient.cancelQueries({ queryKey: inventoryKeys.all });
      applyToCaches(delta);
    },
    onError: (error, { delta }) => {
      applyToCaches(-delta);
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
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey }) > 1) return;
      return invalidateKeys(queryClient, [
        inventoryKeys.all,
        DASHBOARD_QUERY_KEY,
        ACTIVITIES_QUERY_KEY,
      ]);
    },
  });
}
