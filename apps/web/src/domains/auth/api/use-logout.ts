import { useMutation, useQueryClient } from "@tanstack/react-query";

import { EmptyResponseSchema } from "@chagok/contracts";

import { apiFetch } from "@/shared/api";
import { ROUTES } from "@/shared/config";

/**
 * 로그아웃 (`POST /auth/logout`, 204). 버튼은 설정 화면이 맡아요 (SETTINGS, FR-AUTH-03).
 * 성공하면 조회를 멈추고 캐시를 비운 뒤 `/login`으로 **전체 이동**(replace)해요.
 * 클라이언트 이동이면 아직 마운트된 화면이 비운 캐시를 다시 채울 수 있어서, 화면 상태까지 한 번에 버려요.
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
  });
}
