import { useMutation, useQueryClient } from "@tanstack/react-query";

import { SessionSchema } from "@chagok/contracts";

import { apiFetch } from "@/shared/api";

import { startSession } from "./start-session";

/**
 * 가입 없이 둘러보기 (`POST /auth/demo`, 본문 없음). 읽기 전용 데모 세션이 열려요 (`isDemo: true`).
 * 서버가 꺼 두면 `NOT_FOUND`예요. 오류는 호출하는 쪽이 알림으로 보여줘요 (세션 만료가 아니라서 로그인 이동을 막아요)
 */
export function useDemoLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch("/auth/demo", SessionSchema, { method: "POST" }),
    meta: { authRedirect: false },
    onSuccess: (session) => startSession(queryClient, session),
  });
}
