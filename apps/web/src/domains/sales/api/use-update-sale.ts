import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { UpdateSalesEntryInput } from "@chagok/contracts";
import { SalesEntrySchema } from "@chagok/contracts";

import { closingKeys, isDayClosedError } from "@/domains/closing";
import { ACTIVITIES_QUERY_KEY, apiFetch, DASHBOARD_QUERY_KEY, invalidateKeys } from "@/shared/api";
import { TOAST } from "@/shared/config";
import { toast } from "@/shared/ui";

import { salesKeys } from "./sales.queries";

/** 매출 수정 (`PATCH /sales/:id`). `mutate({ id, input })`. 무효화·오류 처리는 `useAddSale`과 같아요 */
export function useUpdateSale() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateSalesEntryInput }) =>
      apiFetch(`/sales/${id}`, SalesEntrySchema, { method: "PATCH", body: input }),
    onSuccess: () => {
      toast.success(TOAST.sale.updated);
      return invalidateKeys(queryClient, [
        salesKeys.all,
        closingKeys.all,
        DASHBOARD_QUERY_KEY,
        ACTIVITIES_QUERY_KEY,
      ]);
    },
    onError: (error) =>
      isDayClosedError(error)
        ? invalidateKeys(queryClient, [closingKeys.all, salesKeys.all])
        : undefined,
  });
}
