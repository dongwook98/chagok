import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from "@nestjs/common";
import type { Response } from "express";

import type { ErrorCode } from "@chagok/contracts";
import { buildErrorBody, ERROR_STATUS } from "@chagok/domain";

import { DomainError } from "./domain-error";

/** Nest 기본 예외(HttpException)의 HTTP 상태를 API-SPEC 오류 코드로 */
function codeOfHttpStatus(status: number): ErrorCode {
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "CONFLICT";
  // 깨진 JSON 본문(400) 등 나머지 4xx는 요청이 잘못된 경우라 검증 오류로 묶어요
  if (status >= 400 && status < 500) return "VALIDATION_ERROR";
  return "INTERNAL";
}

/**
 * 모든 예외를 `{ error: { code, message, details? } }` envelope으로 바꿔요.
 * - `DomainError`: 코드·문구·details를 그대로 (문구가 없으면 코드별 기본 문구)
 * - Nest `HttpException`(없는 경로 등): 상태로 코드를 정하고 문구는 기본값 (내부 문구를 내보내지 않아요)
 * - 그 밖의 예외: `INTERNAL` 500. 스택은 로그에만 남겨요
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof DomainError) {
      const body = buildErrorBody(exception.code, {
        message: exception.hasMessage ? exception.message : undefined,
        details: exception.details,
      });
      response.status(ERROR_STATUS[exception.code]).json(body);
      return;
    }

    if (exception instanceof HttpException) {
      const code = codeOfHttpStatus(exception.getStatus());
      if (code === "INTERNAL") this.logger.error(exception.message, exception.stack);
      response.status(ERROR_STATUS[code]).json(buildErrorBody(code));
      return;
    }

    this.logger.error(
      exception instanceof Error ? exception.message : String(exception),
      exception instanceof Error ? exception.stack : undefined,
    );
    response.status(ERROR_STATUS.INTERNAL).json(buildErrorBody("INTERNAL"));
  }
}
