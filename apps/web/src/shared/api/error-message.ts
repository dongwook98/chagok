import { ERR } from "../config";
import { ApiError } from "./ApiError";

const SPECIFIC_CONFLICTS: readonly string[] = [
  ERR.CONFLICT_EMAIL,
  ERR.CONFLICT_CATEGORY_NAME,
  ERR.CONFLICT_LAST_CATEGORY,
  ERR.CONFLICT_ALREADY_CLOSED,
  ERR.CONFLICT_NOT_CLOSED,
];

/**
 * 오류 → 화면에 보여줄 해요체 문구 (UX-WRITING 4). 모르는 오류는 `ERR.INTERNAL`이에요.
 * `CONFLICT`는 서버 message가 세부 문구(카테고리 이름 중복 등)일 때만 그대로 쓰고, 아니면 `ERR.CONFLICT`예요.
 */
export function getErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return ERR.INTERNAL;
  switch (error.code) {
    case "NETWORK":
      return ERR.NETWORK;
    case "VALIDATION_ERROR":
      return ERR.VALIDATION_ERROR;
    case "UNAUTHORIZED":
      return ERR.UNAUTHORIZED;
    case "FORBIDDEN":
      return ERR.FORBIDDEN;
    case "DEMO_READ_ONLY":
      return ERR.DEMO_READ_ONLY;
    case "NOT_FOUND":
      return ERR.NOT_FOUND;
    case "CONFLICT":
      return SPECIFIC_CONFLICTS.includes(error.message) ? error.message : ERR.CONFLICT;
    case "DAY_CLOSED":
      return ERR.DAY_CLOSED;
    case "INSUFFICIENT_STOCK":
      return ERR.INSUFFICIENT_STOCK;
    case "TOO_MANY_REQUESTS":
      return ERR.TOO_MANY_REQUESTS;
    case "INTERNAL":
      return ERR.INTERNAL;
    default:
      return ERR.INTERNAL;
  }
}
