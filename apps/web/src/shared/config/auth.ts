import { SESSION_COOKIE } from "@chagok/contracts";

/** 로그아웃하면 세션 쿠키에 남기는 값 (M1 목업). 쿠키가 아예 없는 것과 구분해요 */
export const SIGNED_OUT_SESSION = "signed-out";

/**
 * 쿠키가 없을 때 로그인된 상태로 볼지 (ARCHITECTURE 8, USER-FLOWS (e)).
 * M1 목업은 기본값이 "로그인됨"이라 처음 열어도 화면이 바로 보여요 (데모 매장). 로그아웃해야 로그인 화면으로 가요.
 * `AUTH_REQUIRE_SESSION=1`이면 쿠키가 없을 때 로그아웃 상태예요 (M2 동작).
 */
function signedInWithoutCookie(): boolean {
  return process.env.AUTH_REQUIRE_SESSION !== "1";
}

/** 세션 쿠키 값으로 로그인 상태를 판정해요. Next proxy(가드)와 목업 `GET /auth/me`가 같이 써요 */
export function isSignedIn(sessionCookie: string | undefined): boolean {
  if (sessionCookie === undefined || sessionCookie === "") return signedInWithoutCookie();
  return sessionCookie !== SIGNED_OUT_SESSION;
}

export { SESSION_COOKIE };
