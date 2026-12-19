"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { EmptyResponseSchema } from "@chagok/contracts";

import { apiFetch, getErrorMessage } from "@/shared/api";
import { ROUTES } from "@/shared/config";
import { toast } from "@/shared/ui";

/**
 * 로그아웃 (`POST /auth/logout`, FR-AUTH-03). 확인 없이 바로 하고,
 * 성공하면 캐시를 전부 비운 뒤(다른 사람 데이터가 남지 않게) `/login`으로 보내요.
 */
export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: () => apiFetch("/auth/logout", EmptyResponseSchema, { method: "POST" }),
    onSuccess: () => {
      queryClient.clear();
      router.replace(ROUTES.login);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}
