import { useMutation, useQueryClient } from "@tanstack/react-query";

import { SessionSchema, type SignupInput } from "@chagok/contracts";

import { apiFetch } from "@/shared/api";

import { startSession } from "./start-session";

/** 가입 (`POST /auth/signup`, 201). 서버가 매장과 기본 카테고리 6개를 만들어요. 이메일 중복은 `CONFLICT` */
export function useSignup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SignupInput) =>
      apiFetch("/auth/signup", SessionSchema, { method: "POST", body: input }),
    onSuccess: (session) => startSession(queryClient, session),
  });
}
