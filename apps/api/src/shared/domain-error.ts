import type { ApiErrorBody, ErrorCode } from "@chagok/contracts";
import { type DomainFailure, type DomainResult, retryAfterSeconds } from "@chagok/domain";

/**
 * 서비스가 던지는 도메인 오류. 전역 필터(`AllExceptionsFilter`)가 API-SPEC의
 * 오류 envelope과 HTTP 상태로 바꿔요. `message`를 생략하면 코드별 기본 문구를 써요.
 */
export class DomainError extends Error {
  constructor(
    readonly code: ErrorCode,
    message?: string,
    readonly details?: ApiErrorBody["error"]["details"],
  ) {
    super(message ?? code);
    this.name = "DomainError";
    // 필터가 기본 문구를 채울 수 있게 "message를 안 줬는지"를 따로 기억해요
    this.hasMessage = message !== undefined;
  }

  readonly hasMessage: boolean;
}

/** 로그인·가입 시도가 한도를 넘었어요. 전역 필터가 `429 TOO_MANY_REQUESTS`와 `Retry-After`(초) 헤더로 바꿔요 */
export class TooManyAttemptsError extends DomainError {
  readonly retryAfterSeconds: number;

  constructor(retryAfterMs: number) {
    super("TOO_MANY_REQUESTS");
    this.name = "TooManyAttemptsError";
    this.retryAfterSeconds = retryAfterSeconds(retryAfterMs);
  }
}

/** domain 규칙의 실패 결과를 `DomainError`로 */
export function toDomainError(failure: DomainFailure): DomainError {
  return new DomainError(failure.code, failure.message, failure.details);
}

/** domain 규칙 결과에서 값을 꺼내요. 실패면 `DomainError`를 던져요 */
export function unwrap<T>(result: DomainResult<T>): T {
  if (!result.ok) throw toDomainError(result);
  return result.value;
}
