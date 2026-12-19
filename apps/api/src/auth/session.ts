import { createHash, randomBytes } from "node:crypto";

import type { CookieOptions } from "express";

import { SESSION_COOKIE } from "@chagok/contracts";

export { SESSION_COOKIE };
export const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
/** 슬라이딩 갱신 간격: 만료까지 남은 기간이 이만큼 줄었을 때만 연장해요 (요청마다 쓰기 방지) */
export const SESSION_RENEW_AFTER_MS = 24 * 60 * 60 * 1000;

/** 세션 쿠키 공통 옵션 (maxAge 제외) */
export function sessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
  };
}

/** 남은 기간이 갱신 간격 이상 줄었으면 true */
export function shouldRenewSession(expiresAt: Date, now: number = Date.now()): boolean {
  return expiresAt.getTime() - now <= SESSION_MAX_AGE_MS - SESSION_RENEW_AFTER_MS;
}

/** 쿠키에 담는 무작위 토큰 (32바이트, base64url) */
export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/** DB의 `Session.id`: 토큰의 sha256 hex. DB가 새어도 쿠키를 만들 수 없어요 */
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** `Cookie` 헤더에서 세션 토큰만 꺼내요 */
export function readSessionToken(cookieHeader: string | undefined): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === SESSION_COOKIE) {
      const value = part.slice(index + 1).trim();
      return value === "" ? undefined : value;
    }
  }
  return undefined;
}
