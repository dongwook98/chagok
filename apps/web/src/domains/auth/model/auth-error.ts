import { ApiError, getErrorMessage } from "@/shared/api";
import { AUTH, ERR } from "@/shared/config";

/** 폼 상단 알림 문구. 로그인 실패는 어느 필드가 틀렸는지 말하지 않아요 (AUTH 7). 나머지는 공통 문구(네트워크·서버) */
export function authErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code === "UNAUTHORIZED") return ERR.LOGIN_FAILED;
  return getErrorMessage(error);
}

/** 둘러보기를 못 열었을 때 알림 문구. 서버가 둘러보기를 꺼 두면(`NOT_FOUND`) 따로 안내해요 */
export function demoErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code === "NOT_FOUND") return AUTH.login.demoUnavailable;
  return getErrorMessage(error);
}

/** 가입 이메일 중복이면 이메일 필드에 붙여요 */
export function isEmailConflict(error: unknown): boolean {
  return error instanceof ApiError && error.code === "CONFLICT";
}
