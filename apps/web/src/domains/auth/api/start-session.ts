import { type QueryClient } from "@tanstack/react-query";

import type { Session } from "@chagok/contracts";

import { authKeys } from "./auth.queries";

/**
 * 로그인·가입 성공: 이전 사용자의 데이터가 남지 않게 캐시를 모두 비우고(ARCHITECTURE 5.2) 새 세션만 넣어요.
 * 화면 이동(`router.replace('/dashboard')`)은 폼이 해요.
 */
export function startSession(queryClient: QueryClient, session: Session): void {
  queryClient.clear();
  queryClient.setQueryData(authKeys.me(), session);
}
