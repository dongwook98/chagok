import { useMutation, useQueryClient } from "@tanstack/react-query";

import { type LoginInput, SessionSchema } from "@chagok/contracts";

import { apiFetch } from "@/shared/api";

import { startSession } from "./start-session";

/** 로그인 (`POST /auth/login`). 세션 쿠키는 응답이 설정해요. 오류는 폼이 알림으로 보여줘요 */
export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginInput) =>
      apiFetch("/auth/login", SessionSchema, { method: "POST", body: input }),
    onSuccess: (session) => startSession(queryClient, session),
  });
}
