import { type NextRequest, NextResponse } from "next/server";

import { isSignedIn, ROUTES, SESSION_COOKIE, SESSION_EXPIRED_PARAM } from "@/shared/config";

const AUTH_ROUTES: readonly string[] = [ROUTES.login, ROUTES.signup];

function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

/**
 * 인증 가드 (ARCHITECTURE 8, USER-FLOWS (e)). 세션 쿠키만 보고 판정해요 (API를 부르지 않아요).
 * - `(app)` 그룹: 로그아웃 상태면 `/login`
 * - `(auth)` 그룹: 로그인 상태면 `/dashboard`. 단 `?expired`(세션이 끊겨 클라이언트가 보낸 경우)면 쿠키가 남아 있어도 보여줘요 — 서버 세션은 끝났는데 쿠키만 남았을 때 /login ↔ /dashboard 루프를 막아요
 * 쿠키는 있는데 서버 세션이 끝났으면 클라이언트가 `UNAUTHORIZED`를 보고 쿠키를 지운 뒤 `/login`으로 보내요.
 */
export function proxy(request: NextRequest) {
  const signedIn = isSignedIn(request.cookies.get(SESSION_COOKIE)?.value);
  const { pathname, searchParams } = request.nextUrl;
  const authRoute = isAuthRoute(pathname);
  if (authRoute && signedIn && !searchParams.has(SESSION_EXPIRED_PARAM))
    return NextResponse.redirect(new URL(ROUTES.dashboard, request.url));
  if (!authRoute && !signedIn) return NextResponse.redirect(new URL(ROUTES.login, request.url));
  return NextResponse.next();
}

export const config = {
  // 화면 라우트만 (API·정적 파일·개발용 /design 제외). `/`는 page가 /dashboard로 보내요
  matcher: [
    "/",
    "/login",
    "/signup",
    "/dashboard/:path*",
    "/sales/:path*",
    "/expenses/:path*",
    "/inventory/:path*",
    "/closing/:path*",
    "/settings/:path*",
  ],
};
