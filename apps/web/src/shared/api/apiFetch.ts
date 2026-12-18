import type { z } from "zod";

import { ApiErrorBodySchema } from "@chagok/contracts";

import { API_ORIGIN } from "../config";
import { ApiError } from "./ApiError";

const API_PREFIX = "/api/v1";

type QueryValue = string | number | boolean | undefined;

export type ApiFetchOptions = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, QueryValue>;
  signal?: AbortSignal;
  /** 서버 prefetch에서 요청 쿠키를 넘길 때 써요 (`getServerQueryClient` 참고) */
  headers?: Record<string, string>;
};

/** 브라우저는 같은 출처(`/api/v1`, Next rewrites가 전달), 서버는 `API_ORIGIN` 절대 주소로 보내요. */
function buildUrl(path: string, query: ApiFetchOptions["query"]): string {
  const base = typeof window === "undefined" ? `${API_ORIGIN}${API_PREFIX}` : API_PREFIX;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) search.set(key, String(value));
  }
  const qs = search.toString();
  return `${base}${path}${qs ? `?${qs}` : ""}`;
}

async function toApiError(response: Response): Promise<ApiError> {
  const parsed = ApiErrorBodySchema.safeParse(await response.json().catch(() => null));
  if (parsed.success) {
    const { code, message, details } = parsed.data.error;
    return new ApiError({ code, message, status: response.status, details });
  }
  return new ApiError({
    code: "INTERNAL",
    message: "서버에서 문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요",
    status: response.status,
  });
}

/** `/api/v1` 아래 API를 부르고 응답을 contracts 스키마로 파싱해요. 실패는 모두 `ApiError`예요. */
export async function apiFetch<S extends z.ZodType>(
  path: string,
  schema: S,
  { method = "GET", body, query, signal, headers }: ApiFetchOptions = {},
): Promise<z.output<S>> {
  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      signal,
      headers: {
        accept: "application/json",
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      // 서버 prefetch가 Next의 fetch 캐시를 타지 않게 해요
      cache: "no-store",
    });
  } catch (error) {
    // 취소·타임아웃은 NETWORK로 감싸지 않고 signal의 reason(AbortError·TimeoutError)을 그대로 던져요
    if (signal?.aborted) throw signal.reason;
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError({
      code: "NETWORK",
      message: "네트워크 연결을 확인해 주세요",
      status: 0,
    });
  }

  if (!response.ok) throw await toApiError(response);
  try {
    const data: unknown = response.status === 204 ? undefined : await response.json();
    return schema.parse(data);
  } catch (error) {
    // 본문이 JSON이 아니거나 스키마와 다르면 서버(계약) 문제예요. 개발 중에는 원인을 콘솔에 남겨요
    if (signal?.aborted) throw signal.reason;
    if (process.env.NODE_ENV !== "production") {
      console.warn(`[apiFetch] ${method} ${path} 응답을 해석하지 못했어요`, error);
    }
    throw new ApiError({
      code: "INTERNAL",
      message: "서버 응답을 이해하지 못했어요",
      status: response.status,
    });
  }
}
