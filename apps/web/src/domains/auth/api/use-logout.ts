"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { EmptyResponseSchema } from "@chagok/contracts";

import { apiFetch, beginSignOut, endSignOut, getErrorMessage } from "@/shared/api";
import { ROUTES } from "@/shared/config";
import { toast } from "@/shared/ui";

/**
 * 로그아웃 (`POST /auth/logout`, FR-AUTH-03). 확인 없이 바로 해요.
 * 성공하면 조회를 멈추고 캐시를 비운 뒤 `/login`(기본, 둘러보기 배너는 `/signup`)으로 **전체 이동**(replace)해요 — 클라이언트 이동이면
 * 아직 떠 있는 화면의 observer가 비운 캐시를 다시 채우거나(`/auth/me` 401 → 만료 처리) 이동과 경쟁할 수 있어서요.
 * 요청을 보내기 전부터 401 만료 처리를 미뤄요(`beginSignOut`). 서버 세션이 지워진 뒤 남은 조회가 401을 받아도
 * `/login?expired=1`로 덮어쓰지 않게요 (#72).
 */
export function useLogout({ redirectTo = ROUTES.login }: { redirectTo?: string } = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch("/auth/logout", EmptyResponseSchema, { method: "POST" }),
    onMutate: () => beginSignOut(queryClient),
    onSuccess: async () => {
      await queryClient.cancelQueries();
      queryClient.clear();
      window.location.replace(redirectTo);
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
      // 그사이 401이 왔다면 세션은 이미 끝났어요 → 만료 처리로 /login?expired=1
      endSignOut(queryClient);
    },
  });
}
