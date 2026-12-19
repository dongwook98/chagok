import { useMutation, useQueryClient } from "@tanstack/react-query";

import { EmptyResponseSchema } from "@chagok/contracts";

import { apiFetch } from "@/shared/api";

/**
 * 로그아웃 (`POST /auth/logout`, 204). 성공하면 캐시를 모두 비워요.
 * 버튼과 `/login` 이동(`router.replace`)은 설정 화면이 맡아요 (SETTINGS, FR-AUTH-03).
 */
export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch("/auth/logout", EmptyResponseSchema, { method: "POST" }),
    onSuccess: () => queryClient.clear(),
  });
}
