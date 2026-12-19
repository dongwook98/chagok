import { isServer, QueryCache, QueryClient } from "@tanstack/react-query";

import { EmptyResponseSchema } from "@chagok/contracts";

import { ROUTES } from "../config";
import { ApiError } from "./ApiError";
import { apiFetch } from "./apiFetch";

/** 서버 prefetch가 요청 헤더(쿠키)를 queryFn까지 넘기는 값 */
export type ForwardHeaders = Record<string, string>;

/**
 * QueryClient별 전달 헤더. query `meta`에 넣으면 `dehydrate`가 HTML(RSC payload)에 그대로 실어
 * 브라우저로 쿠키가 새요. 그래서 직렬화되지 않는 WeakMap에 둬요.
 */
const forwardedHeaders = new WeakMap<QueryClient, ForwardHeaders>();

/** queryFn에서 `getForwardHeaders(ctx.client)`로 읽어 `apiFetch`의 `headers`에 넘겨요. */
export function getForwardHeaders(client: QueryClient): ForwardHeaders | undefined {
  return forwardedHeaders.get(client);
}

/** 4xx는 다시 해도 같아요. 네트워크·5xx만 최대 2번 재시도해요. */
export function shouldRetryQuery(failureCount: number, error: Error): boolean {
  if (error instanceof ApiError && error.status < 500 && error.status > 0) return false;
  return failureCount < 2;
}

/**
 * 차곡 QueryClient 기본값 (PITFALLS 4). `staleTime`은 서버에서 hydrate한 데이터를
 * 클라이언트가 바로 다시 받지 않게 0보다 크게 둬요.
 */
export function makeQueryClient(options?: {
  forwardHeaders?: ForwardHeaders;
  /** 서버 prefetch용이면 재시도하지 않아요. 실패한 쿼리는 dehydrate되지 않고 브라우저가 다시 불러요. */
  isServerPrefetch?: boolean;
  /** 조회가 `UNAUTHORIZED`(세션 만료·로그아웃)로 실패하면 불러요 (USER-FLOWS (e)). 브라우저 클라이언트만 써요 */
  onUnauthorized?: (client: QueryClient) => void;
}): QueryClient {
  const onUnauthorized = options?.onUnauthorized;
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => {
        if (onUnauthorized && error instanceof ApiError && error.code === "UNAUTHORIZED") {
          onUnauthorized(client);
        }
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: options?.isServerPrefetch ? false : shouldRetryQuery,
      },
      mutations: { retry: 0 },
    },
  });
  if (options?.forwardHeaders) forwardedHeaders.set(client, options.forwardHeaders);
  return client;
}

let browserQueryClient: QueryClient | undefined;

/** 서버는 요청마다 새로, 브라우저는 하나를 계속 써요 (TanStack advanced SSR 패턴) */
export function getQueryClient(): QueryClient {
  // 서버 렌더 중 실패한 쿼리를 재시도하며 응답을 붙잡지 않게 해요 (브라우저가 다시 불러와요)
  if (isServer) return makeQueryClient({ isServerPrefetch: true });
  browserQueryClient ??= makeQueryClient({ onUnauthorized: redirectToLogin });
  return browserQueryClient;
}

let redirectingToLogin = false;

/**
 * 세션이 끊겼을 때: 캐시를 비우고, 세션 쿠키를 지운 뒤(`POST /auth/logout`) 로그인 화면으로 가요.
 * 쿠키를 먼저 지워야 proxy가 /login을 다시 /dashboard로 보내지 않아요. 여러 조회가 한꺼번에 실패해도 한 번만 이동해요.
 * 전체 이동(replace)이라 남은 화면 상태도 정리되고 뒤로가기로 돌아오지 않아요.
 */
function redirectToLogin(client: QueryClient): void {
  if (redirectingToLogin) return;
  redirectingToLogin = true;
  client.clear();
  void apiFetch("/auth/logout", EmptyResponseSchema, { method: "POST" })
    .catch(() => undefined)
    .finally(() => window.location.replace(ROUTES.login));
}
