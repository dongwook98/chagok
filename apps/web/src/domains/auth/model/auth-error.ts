import { ApiError, getErrorMessage } from "@/shared/api";
import { ERR } from "@/shared/config";

/** 폼 상단 알림 문구. 로그인 실패는 어느 필드가 틀렸는지 말하지 않아요 (AUTH 7). 나머지는 공통 문구(네트워크·서버) */
export function authErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code === "UNAUTHORIZED") return ERR.LOGIN_FAILED;
  return getErrorMessage(error);
}

/** 가입 이메일 중복이면 이메일 필드에 붙여요 */
export function isEmailConflict(error: unknown): boolean {
  return error instanceof ApiError && error.code === "CONFLICT";
}
