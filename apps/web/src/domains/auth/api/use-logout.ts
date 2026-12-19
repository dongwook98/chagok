"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { EmptyResponseSchema } from "@chagok/contracts";

import { apiFetch, getErrorMessage } from "@/shared/api";
import { ROUTES } from "@/shared/config";
import { toast } from "@/shared/ui";

/**
 * 로그아웃 (`POST /auth/logout`, FR-AUTH-03). 확인 없이 바로 하고,
 * 성공하면 `/login`으로 보낸 뒤 캐시를 전부 비워요(다른 사람 데이터가 남지 않게).
 */
export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: () => apiFetch("/auth/logout", EmptyResponseSchema, { method: "POST" }),
    onSuccess: async () => {
      // 이동 전에 비우면 아직 떠 있는 화면의 observer가 `/auth/me`를 다시 불러요. 진행 중인 요청을 멈추고
      // 먼저 이동한 뒤 비워요
      await queryClient.cancelQueries();
      router.replace(ROUTES.login);
      queryClient.clear();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}
