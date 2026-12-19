import { createHash, randomBytes } from "node:crypto";

import { SESSION_COOKIE } from "@chagok/contracts";

export { SESSION_COOKIE };
export const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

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
