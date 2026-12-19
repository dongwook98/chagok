import type { ApiErrorBody, ErrorCode } from "@chagok/contracts";

/** 도메인 규칙의 결과. 목업 핸들러·api가 이걸 HTTP 응답(성공 또는 오류 envelope)으로 바꿔요 */
export type DomainFailure = {
  ok: false;
  code: ErrorCode;
  message?: string;
  details?: ApiErrorBody["error"]["details"];
};
export type DomainResult<T> = { ok: true; value: T } | DomainFailure;

export function ok<T>(value: T): DomainResult<T> {
  return { ok: true, value };
}

export function fail(
  code: ErrorCode,
  options: { message?: string; details?: ApiErrorBody["error"]["details"] } = {},
): DomainFailure {
  return { ok: false, code, ...options };
}

/** 필드 하나에 붙는 `VALIDATION_ERROR` */
export function fieldError(path: string, message: string): DomainFailure {
  return fail("VALIDATION_ERROR", { message, details: [{ path: [path], message }] });
}
