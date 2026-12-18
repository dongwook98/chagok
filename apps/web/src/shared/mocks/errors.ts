import { HttpResponse } from "msw";
import type { z } from "zod";

import type { ApiErrorBody, ErrorCode } from "@chagok/contracts";
import { ErrorCodeSchema } from "@chagok/contracts";

/** 오류 코드별 HTTP 상태 (API-SPEC 1) */
const ERROR_STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  DAY_CLOSED: 409,
  INSUFFICIENT_STOCK: 409,
  INTERNAL: 500,
};

const DEFAULT_MESSAGE: Record<ErrorCode, string> = {
  VALIDATION_ERROR: "입력한 내용을 확인해 주세요",
  UNAUTHORIZED: "로그인이 필요해요",
  FORBIDDEN: "이 작업을 할 권한이 없어요",
  NOT_FOUND: "찾을 수 없어요",
  CONFLICT: "이미 처리된 요청이에요",
  DAY_CLOSED: "마감된 날은 수정할 수 없어요. 마감을 다시 열어주세요",
  INSUFFICIENT_STOCK: "재고가 부족해서 줄일 수 없어요",
  INTERNAL: "서버에서 문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요",
};

/** API-SPEC의 오류 envelope 응답 */
export function errorResponse(
  code: ErrorCode,
  options: { message?: string; details?: ApiErrorBody["error"]["details"] } = {},
): Response {
  const body: ApiErrorBody = {
    error: {
      code,
      message: options.message ?? DEFAULT_MESSAGE[code],
      ...(options.details ? { details: options.details } : {}),
    },
  };
  return HttpResponse.json(body, { status: ERROR_STATUS[code] });
}

/** zod 검증 실패를 `VALIDATION_ERROR`(400)로 바꿔요. `message`는 첫 번째 사유예요 */
export function validationErrorResponse(error: z.ZodError): Response {
  return errorResponse("VALIDATION_ERROR", {
    message: error.issues[0]?.message ?? DEFAULT_MESSAGE.VALIDATION_ERROR,
    details: error.issues.map((issue) => ({
      path: issue.path.map((segment) =>
        typeof segment === "symbol" ? segment.toString() : segment,
      ),
      message: issue.message,
    })),
  });
}

/** `?__error=<CODE>` 값을 오류 코드로 바꿔요. `1`·`true` 등 코드가 아닌 값은 `INTERNAL`이에요 */
export function parseErrorCode(value: string): ErrorCode {
  const parsed = ErrorCodeSchema.safeParse(value);
  return parsed.success ? parsed.data : "INTERNAL";
}
