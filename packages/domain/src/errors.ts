import type { ApiErrorBody, ErrorCode } from "@chagok/contracts";

import { ERROR_MESSAGES } from "./messages";

/** 오류 코드별 HTTP 상태 (API-SPEC 1) */
export const ERROR_STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  DEMO_READ_ONLY: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  DAY_CLOSED: 409,
  INSUFFICIENT_STOCK: 409,
  TOO_MANY_REQUESTS: 429,
  INTERNAL: 500,
};

/** 오류 코드별 기본 문구. 규칙이 따로 문구를 주지 않으면 이걸 써요 */
export const DEFAULT_ERROR_MESSAGE: Record<ErrorCode, string> = {
  VALIDATION_ERROR: "입력한 내용을 확인해 주세요",
  UNAUTHORIZED: "로그인이 필요해요",
  FORBIDDEN: "이 작업을 할 권한이 없어요",
  DEMO_READ_ONLY: ERROR_MESSAGES.DEMO_READ_ONLY,
  NOT_FOUND: "찾을 수 없어요",
  CONFLICT: "이미 처리된 요청이에요",
  DAY_CLOSED: "마감된 날은 수정할 수 없어요. 마감을 다시 열어주세요",
  INSUFFICIENT_STOCK: "재고가 부족해서 줄일 수 없어요",
  TOO_MANY_REQUESTS: "시도가 너무 많아요. 잠시 후 다시 시도해 주세요",
  INTERNAL: "서버에서 문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요",
};

/** API-SPEC의 오류 envelope 본문 */
export function buildErrorBody(
  code: ErrorCode,
  options: { message?: string; details?: ApiErrorBody["error"]["details"] } = {},
): ApiErrorBody {
  return {
    error: {
      code,
      message: options.message ?? DEFAULT_ERROR_MESSAGE[code],
      ...(options.details ? { details: options.details } : {}),
    },
  };
}

/** zod 오류에서 쓰는 부분만 (domain이 zod에 의존하지 않도록 구조로만 받아요) */
type IssueLike = { path: readonly PropertyKey[]; message: string };

/** zod 검증 실패를 `VALIDATION_ERROR` envelope으로. `message`는 첫 번째 사유예요 */
export function validationErrorBody(error: { issues: readonly IssueLike[] }): ApiErrorBody {
  return buildErrorBody("VALIDATION_ERROR", {
    message: error.issues[0]?.message,
    details: error.issues.map((issue) => ({
      path: issue.path.map((segment) =>
        typeof segment === "symbol" ? segment.toString() : (segment as string | number),
      ),
      message: issue.message,
    })),
  });
}
