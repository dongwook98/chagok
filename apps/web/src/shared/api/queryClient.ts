import { isServer, MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

import { EmptyResponseSchema } from "@chagok/contracts";

import { ROUTES, SESSION_EXPIRED_PARAM } from "../config";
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
 * 직접 로그아웃하는 동안의 상태 (#72). 로그아웃 요청이 서버 세션을 지운 직후 화면에 남은 조회가 401을 받으면
 * 만료 처리(`/login?expired=1`)가 로그아웃 이동(`/login`)을 덮어써요. 그래서 그동안의 401은 미뤄 둬요.
 */
const signOutStates = new WeakMap<QueryClient, { missedUnauthorized: boolean }>();
const unauthorizedHandlers = new WeakMap<QueryClient, (client: QueryClient) => void>();

/** 로그아웃 요청을 보내기 직전에 불러요. 이 client의 401 만료 처리를 미뤄요 */
export function beginSignOut(client: QueryClient): void {
  signOutStates.set(client, { missedUnauthorized: false });
}

/**
 * 로그아웃이 실패해 화면에 남을 때 불러요. 그사이 401이 왔다면 서버 세션은 이미 끝난 거라
 * 미뤄 둔 만료 처리를 지금 해요. 성공했을 때는 부르지 않아요 (곧 전체 이동해요).
 */
export function endSignOut(client: QueryClient): void {
  const state = signOutStates.get(client);
  signOutStates.delete(client);
  if (state?.missedUnauthorized) unauthorizedHandlers.get(client)?.(client);
}

/**
 * 차곡 QueryClient 기본값 (PITFALLS 4). `staleTime`은 서버에서 hydrate한 데이터를
 * 클라이언트가 바로 다시 받지 않게 0보다 크게 둬요.
 */
export function makeQueryClient(options?: {
  forwardHeaders?: ForwardHeaders;
  /** 서버 prefetch용이면 재시도하지 않아요. 실패한 쿼리는 dehydrate되지 않고 브라우저가 다시 불러요. */
  isServerPrefetch?: boolean;
  /**
   * 조회·저장이 `UNAUTHORIZED`(세션 만료·로그아웃)로 실패하면 불러요 (USER-FLOWS (e)). 브라우저 클라이언트만 써요.
   * 로그인처럼 `UNAUTHORIZED`가 "세션 없음"이 아닌 mutation은 `meta: { authRedirect: false }`로 빼요.
   */
  onUnauthorized?: (client: QueryClient) => void;
}): QueryClient {
  const onUnauthorized = options?.onUnauthorized;
  const handleAuthError = (error: Error) => {
    if (!onUnauthorized || !(error instanceof ApiError) || error.code !== "UNAUTHORIZED") return;
    const signOut = signOutStates.get(client);
    if (signOut) {
      // 직접 로그아웃 중이에요. 만료 처리는 미뤄 두고, 로그아웃이 실패하면 그때 처리해요
      signOut.missedUnauthorized = true;
      return;
    }
    onUnauthorized(client);
  };
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: handleAuthError }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        if (mutation.meta?.authRedirect !== false) handleAuthError(error);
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
  if (onUnauthorized) unauthorizedHandlers.set(client, onUnauthorized);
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
 * 세션이 끊겼을 때: 조회를 멈추고 캐시를 비운 뒤, 세션 쿠키 정리(`POST /auth/logout`, 실패해도 진행)하고 `/login?expired=1`로 가요.
 * `expired`가 붙으면 쿠키가 남아 있어도 proxy가 /login을 보여줘서 루프가 생기지 않아요. 여러 조회가 한꺼번에 실패해도 한 번만 이동해요.
 * 전체 이동(replace)이라 남은 화면 상태도 정리되고 뒤로가기로 돌아오지 않아요.
 */
function redirectToLogin(client: QueryClient): void {
  if (redirectingToLogin) return;
  redirectingToLogin = true;
  void client.cancelQueries();
  client.clear();
  void apiFetch("/auth/logout", EmptyResponseSchema, { method: "POST" })
    .catch(() => undefined)
    .finally(() => window.location.replace(`${ROUTES.login}?${SESSION_EXPIRED_PARAM}=1`));
}
