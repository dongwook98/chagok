import { SESSION_COOKIE } from "@chagok/contracts";

/** 로그아웃하면 세션 쿠키에 남기는 값 (M1 목업). 쿠키가 아예 없는 것과 구분해요 */
export const SIGNED_OUT_SESSION = "signed-out";

/** 세션이 끊겨 로그인 화면으로 보낼 때 붙이는 쿼리. proxy가 쿠키가 남아 있어도 `/login`을 보여줘요 (리다이렉트 루프 방지) */
export const SESSION_EXPIRED_PARAM = "expired";

/**
 * 쿠키가 없을 때 로그인된 상태(데모 매장)로 볼지 (ARCHITECTURE 8, USER-FLOWS (e)).
 * - 개발·테스트(M1 목업)는 기본이 "로그인됨"이라 처음 열어도 화면이 바로 보여요. 로그아웃해야 로그인 화면으로 가요.
 * - 프로덕션 빌드는 기본이 "로그인 필요"예요 (fail-closed). 데모 배포만 `AUTH_DEMO_SESSION=1`로 켜요.
 * - `AUTH_REQUIRE_SESSION=1`이면 어디서든 로그인 필요 (M2 동작을 개발에서 확인할 때)
 */
function signedInWithoutCookie(): boolean {
  if (process.env.AUTH_REQUIRE_SESSION === "1") return false;
  if (process.env.AUTH_DEMO_SESSION === "1") return true;
  return process.env.NODE_ENV !== "production";
}

/** 세션 쿠키 값으로 로그인 상태를 판정해요. Next proxy(가드)와 목업 `GET /auth/me`가 같이 써요 */
export function isSignedIn(sessionCookie: string | undefined): boolean {
  if (sessionCookie === undefined || sessionCookie === "") return signedInWithoutCookie();
  return sessionCookie !== SIGNED_OUT_SESSION;
}

export { SESSION_COOKIE };
