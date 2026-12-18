// 서버 컴포넌트(page.tsx)에서만 import해요. 클라이언트 컴포넌트에서 가져오면 빌드가 실패해요.
import "server-only";

import type { QueryClient } from "@tanstack/react-query";
import { cookies } from "next/headers";
import { cache } from "react";

import { makeQueryClient } from "@/shared/api";
import { todayKst } from "@/shared/lib";

/**
 * 요청마다 하나인 서버용 QueryClient. 요청의 쿠키를 QueryClient에 담아 두면
 * queryFn이 `apiFetch(..., { headers: getForwardHeaders(client) })`로 API 서버에 그대로 넘겨요.
 * (query `meta`에 넣으면 dehydrate가 쿠키를 HTML에 싣기 때문에 쓰지 않아요.)
 */
export const getServerQueryClient = cache(async (): Promise<QueryClient> => {
  const cookie = (await cookies()).toString();
  return makeQueryClient({ forwardHeaders: cookie ? { cookie } : {}, isServerPrefetch: true });
});

/** 요청마다 한 번 계산하는 서버의 영업일. layout(Provider)과 page(prefetch)가 같은 값을 써요 */
export const getServerBusinessDate = cache(() => todayKst());
