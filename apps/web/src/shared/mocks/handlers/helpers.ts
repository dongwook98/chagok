import { HttpResponse } from "msw";
import type { z } from "zod";

import { errorResponse, validationErrorResponse } from "../errors";
import type { OpResult } from "../operations/result";

/** 요청 본문 JSON. 본문이 없거나 JSON이 아니면 `undefined`라서 스키마 검증이 `VALIDATION_ERROR`로 막아요 */
export async function readJson(request: Request): Promise<unknown> {
  return request.json().catch(() => undefined);
}

/** 쿼리 문자열을 객체로 (`__error` 같은 제어용 키는 스키마가 무시해요) */
export function readQuery(request: Request): Record<string, string> {
  return Object.fromEntries(new URL(request.url).searchParams);
}

/** `:id` 같은 경로 변수 한 개 */
export function pathParam(
  params: Record<string, string | readonly string[] | undefined>,
  name: string,
) {
  const value = params[name];
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export type Parsed<T> = { ok: true; data: T } | { ok: false; response: Response };

/** 요청 값을 contracts 스키마로 검증해요. 실패하면 `VALIDATION_ERROR`(400) 응답을 같이 돌려줘요 */
export function parseWith<S extends z.ZodType>(schema: S, value: unknown): Parsed<z.output<S>> {
  const parsed = schema.safeParse(value);
  return parsed.success
    ? { ok: true, data: parsed.data }
    : { ok: false, response: validationErrorResponse(parsed.error) };
}

/**
 * 연산 결과를 응답으로: 성공이면 `schema`로 한 번 더 확인한 본문(기본 200), 실패면 오류 envelope.
 * 응답도 스키마로 검증해서 목업이 계약에서 벗어나지 않게 해요.
 */
export function respond<S extends z.ZodType>(
  result: OpResult<unknown>,
  schema: S,
  status = 200,
): Response {
  if (!result.ok) {
    return errorResponse(result.code, { message: result.message, details: result.details });
  }
  return Response.json(schema.parse(result.value), { status });
}

/** 본문 없는 성공 (삭제 204) */
export function respondNoContent(result: OpResult<null>): Response {
  if (!result.ok) {
    return errorResponse(result.code, { message: result.message, details: result.details });
  }
  return new HttpResponse(null, { status: 204 });
}
