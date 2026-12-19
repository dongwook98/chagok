import { HttpResponse } from "msw";
import type { z } from "zod";

import type { ApiErrorBody, ErrorCode } from "@chagok/contracts";
import { ErrorCodeSchema } from "@chagok/contracts";
import { buildErrorBody, ERROR_STATUS, validationErrorBody } from "@chagok/domain";

/** API-SPEC의 오류 envelope 응답 (본문·상태·기본 문구는 @chagok/domain, api와 같은 값이에요) */
export function errorResponse(
  code: ErrorCode,
  options: { message?: string; details?: ApiErrorBody["error"]["details"] } = {},
): Response {
  return HttpResponse.json(buildErrorBody(code, options), { status: ERROR_STATUS[code] });
}

/** zod 검증 실패를 `VALIDATION_ERROR`(400)로 바꿔요. `message`는 첫 번째 사유예요 */
export function validationErrorResponse(error: z.ZodError): Response {
  return HttpResponse.json(validationErrorBody(error), { status: ERROR_STATUS.VALIDATION_ERROR });
}

/** `?__error=<CODE>` 값을 오류 코드로 바꿔요. `1`·`true` 등 코드가 아닌 값은 `INTERNAL`이에요 */
export function parseErrorCode(value: string): ErrorCode {
  const parsed = ErrorCodeSchema.safeParse(value);
  return parsed.success ? parsed.data : "INTERNAL";
}
