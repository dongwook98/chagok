import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from "@nestjs/common";
import type { Response } from "express";

import type { ErrorCode } from "@chagok/contracts";
import { buildErrorBody, ERROR_STATUS } from "@chagok/domain";

import { DomainError } from "./domain-error";

/** HTTP 상태를 API-SPEC 오류 코드로. 명세에 없는 4xx(413·415·429 …)는 요청이 잘못된 경우라 `VALIDATION_ERROR`로 묶어요 */
function codeOfHttpStatus(status: number): ErrorCode {
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "CONFLICT";
  if (status >= 400 && status < 500) return "VALIDATION_ERROR";
  return "INTERNAL";
}

/**
 * 클라이언트 잘못으로 난 4xx 상태를 꺼내요. Nest `HttpException`뿐 아니라 body-parser·express가 던지는
 * 일반 Error(`PayloadTooLargeError` 413, 깨진 JSON 400 …)도 숫자 `status`/`statusCode`를 갖고 있어요.
 */
function clientErrorStatus(exception: unknown): number | undefined {
  let status: unknown;
  if (exception instanceof HttpException) {
    status = exception.getStatus();
  } else if (typeof exception === "object" && exception !== null) {
    const candidate = exception as { status?: unknown; statusCode?: unknown };
    status = candidate.status ?? candidate.statusCode;
  }
  return typeof status === "number" && Number.isInteger(status) && status >= 400 && status < 500
    ? status
    : undefined;
}

/**
 * 모든 예외를 `{ error: { code, message, details? } }` envelope으로 바꿔요.
 * - `DomainError`: 코드·문구·details를 그대로 (문구가 없으면 코드별 기본 문구), 상태는 `ERROR_STATUS`
 * - 4xx 예외(`HttpException`, body-parser 오류 등): **실제 HTTP 상태를 유지**하고 코드만 매핑해요.
 *   문구는 기본값이라 내부 문구를 내보내지 않아요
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

    const status = clientErrorStatus(exception);
    if (status !== undefined) {
      response.status(status).json(buildErrorBody(codeOfHttpStatus(status)));
      return;
    }

    this.logger.error(
      exception instanceof Error ? exception.message : String(exception),
      exception instanceof Error ? exception.stack : undefined,
    );
    response.status(ERROR_STATUS.INTERNAL).json(buildErrorBody("INTERNAL"));
  }
}
