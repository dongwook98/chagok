"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { EmptyResponseSchema } from "@chagok/contracts";

import { apiFetch, getErrorMessage } from "@/shared/api";
import { ROUTES } from "@/shared/config";
import { toast } from "@/shared/ui";

/**
 * 로그아웃 (`POST /auth/logout`, FR-AUTH-03). 확인 없이 바로 해요.
 * 성공하면 조회를 멈추고 캐시를 비운 뒤 `/login`으로 **전체 이동**(replace)해요 — 클라이언트 이동이면
 * 아직 떠 있는 화면의 observer가 비운 캐시를 다시 채우거나(`/auth/me` 401 → 만료 처리) 이동과 경쟁할 수 있어서요.
 */
export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch("/auth/logout", EmptyResponseSchema, { method: "POST" }),
    onSuccess: async () => {
      await queryClient.cancelQueries();
      queryClient.clear();
      window.location.replace(ROUTES.login);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}
