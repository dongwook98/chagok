import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { UpdateStoreInput } from "@chagok/contracts";
import { StoreSchema } from "@chagok/contracts";

import { apiFetch, AUTH_ME_QUERY_KEY, CLOSINGS_QUERY_KEY, invalidateKeys } from "@/shared/api";
import { TOAST } from "@/shared/config";
import { toast } from "@/shared/ui";

import { storeKeys } from "./store.queries";

/**
 * 매장 정보 수정 (`PATCH /store`). 성공하면 응답으로 `['store']`를 바로 바꿔서 헤더 매장 이름이 즉시 따라오고(FR-SET-01),
 * `store`·`closings`(마감 미리보기의 시작 시재 기본값)·`auth/me`(세션에 담긴 매장 이름)를 무효화해요. 실패는 호출하는 폼이 카드 안에 보여줘요.
 */
export function useUpdateStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateStoreInput) =>
      apiFetch("/store", StoreSchema, { method: "PATCH", body: input }),
    onSuccess: (store) => {
      queryClient.setQueryData(storeKeys.all, store);
      toast.success(TOAST.store.updated);
      return invalidateKeys(queryClient, [storeKeys.all, CLOSINGS_QUERY_KEY, AUTH_ME_QUERY_KEY]);
    },
  });
}
