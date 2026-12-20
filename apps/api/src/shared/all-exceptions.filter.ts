import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from "@nestjs/common";
import type { Response } from "express";

import { type ErrorCode, RequestBodyObjectSchema } from "@chagok/contracts";
import { buildErrorBody, ERROR_STATUS, validationErrorBody } from "@chagok/domain";

import { DomainError, TooManyAttemptsError } from "./domain-error";

/** HTTP 상태를 API-SPEC 오류 코드로. 명세에 없는 4xx(413·415 …)는 요청이 잘못된 경우라 `VALIDATION_ERROR`로 묶어요 */
function codeOfHttpStatus(status: number): ErrorCode {
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "CONFLICT";
  if (status === 429) return "TOO_MANY_REQUESTS";
  if (status >= 400 && status < 500) return "VALIDATION_ERROR";
  return "INTERNAL";
}

/**
 * 깨진 JSON 본문인지. body-parser의 `SyntaxError`(`type: "entity.parse.failed"`)를 Nest가 `BadRequestException(원래 문구)`로
 * 바꿔서 던져요 (`type`·`cause`가 사라져요). 경로 인코딩 오류(`Failed to decode param '%FF'`)도 같은 예외로 와서,
 * JSON 파싱 문구(V8 `JSON.parse`의 "... in JSON at position", "Unexpected end of JSON input", "... is not valid JSON")만
 * 골라내요. 그 밖의 `BadRequestException`은 일반 4xx로 처리돼요.
 */
function isJsonParseError(exception: unknown): boolean {
  if (exception instanceof BadRequestException) return /\bJSON\b/.test(exception.message);
  return (
    typeof exception === "object" &&
    exception !== null &&
    (exception as { type?: unknown }).type === "entity.parse.failed"
  );
}

/**
 * 깨진 JSON은 목업처럼 "본문이 없는 요청"으로 봐요 (목업은 `request.json()` 실패를 `undefined`로 두고 스키마가 판정해요).
 * 본문을 받는 엔드포인트에서는 목업과 같은 사유(`expected object, received undefined`)와 `path: []`가 나가요.
 * 본문을 받지 않는 엔드포인트(로그아웃·다시 열기·DELETE)는 목업이 본문을 무시해 성공하지만, api는 body-parser가
 * 라우팅 전에 실패해서 400이에요 (웹은 그런 요청을 보내지 않아요).
 */
function missingBodyError(): DomainError {
  const parsed = RequestBodyObjectSchema.safeParse(undefined);
  const { message, details } = validationErrorBody(
    parsed.success ? { issues: [] } : parsed.error,
  ).error;
  return new DomainError("VALIDATION_ERROR", message, details);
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

  catch(thrown: unknown, host: ArgumentsHost): void {
    const exception = isJsonParseError(thrown) ? missingBodyError() : thrown;
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof DomainError) {
      const body = buildErrorBody(exception.code, {
        message: exception.hasMessage ? exception.message : undefined,
        details: exception.details,
      });
      if (exception instanceof TooManyAttemptsError) {
        response.setHeader("Retry-After", String(exception.retryAfterSeconds));
      }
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
