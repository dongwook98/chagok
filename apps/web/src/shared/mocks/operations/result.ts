import type { ApiErrorBody, ErrorCode } from "@chagok/contracts";

/** 목업 도메인 연산의 결과. 핸들러가 이걸 HTTP 응답(성공 또는 오류 envelope)으로 바꿔요 */
export type OpFailure = {
  ok: false;
  code: ErrorCode;
  message?: string;
  details?: ApiErrorBody["error"]["details"];
};
export type OpResult<T> = { ok: true; value: T } | OpFailure;

export function ok<T>(value: T): OpResult<T> {
  return { ok: true, value };
}

export function fail(
  code: ErrorCode,
  options: { message?: string; details?: ApiErrorBody["error"]["details"] } = {},
): OpFailure {
  return { ok: false, code, ...options };
}

/** 필드 하나에 붙는 `VALIDATION_ERROR` */
export function fieldError(path: string, message: string): OpFailure {
  return fail("VALIDATION_ERROR", { message, details: [{ path: [path], message }] });
}
