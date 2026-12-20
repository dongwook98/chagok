import { http, HttpResponse } from "msw";

import {
  LoginInputSchema,
  type Session,
  SessionSchema,
  SignupInputSchema,
  type Store,
} from "@chagok/contracts";
import { type AuthAttempt, retryAfterSeconds } from "@chagok/domain";

import { ERR, isSignedIn, SESSION_COOKIE, SIGNED_OUT_SESSION } from "@/shared/config";

import { getAuthAttempts, getDb, MOCK_CLIENT_IP, setMockScenario } from "../db";
import { errorResponse } from "../errors";
import { parseWith, readJson } from "./helpers";

/** 쿠키 없이 들어온 데모 사장님 (M1 기본값은 로그인된 상태) */
export const DEMO_EMAIL = "owner@example.com";
/** 목업에서 로그인 실패를 보고 싶을 때 쓰는 비밀번호 (스크린샷·테스트용) */
export const MOCK_WRONG_PASSWORD = "wrong-password";
/** 목업에서 이메일 중복을 보고 싶을 때 쓰는 이메일 */
export const MOCK_TAKEN_EMAIL = "taken@example.com";

const SESSION_PREFIX = "mock.";

function readSessionCookie(request: Request): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE) return rest.join("=");
  }
  return undefined;
}

/** 목업 세션 쿠키 값에 이메일을 담아요 (서버 저장소 없이 `GET /auth/me`가 같은 이메일을 돌려줘요) */
function sessionCookie(value: string): string {
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`;
}

function emailFromCookie(value: string | undefined): string {
  if (!value?.startsWith(SESSION_PREFIX)) return DEMO_EMAIL;
  try {
    return decodeURIComponent(value.slice(SESSION_PREFIX.length)) || DEMO_EMAIL;
  } catch {
    return DEMO_EMAIL;
  }
}

function toSession(email: string, store: Store): Session {
  return SessionSchema.parse({
    user: { id: "u_1", email },
    store: { id: store.id, name: store.name, businessType: store.businessType },
  });
}

function sessionResponse(email: string, status: number): Response {
  return HttpResponse.json(toSession(email, getDb().store), {
    status,
    headers: { "set-cookie": sessionCookie(`${SESSION_PREFIX}${encodeURIComponent(email)}`) },
  });
}

/** 시도 한도를 넘었을 때: api와 같은 `429 TOO_MANY_REQUESTS` + `Retry-After` */
function tooManyAttempts(attempt: Extract<AuthAttempt, { ok: false }>): Response {
  const response = errorResponse("TOO_MANY_REQUESTS");
  response.headers.set("retry-after", String(retryAfterSeconds(attempt.retryAfterMs)));
  return response;
}

/**
 * 인증 (API-SPEC 3). M1 목업이라 형식만 맞으면 성공해요 (FR-AUTH-01/02).
 * - 로그인: 지금 목업 DB(시드 매장)로 들어가요. 비밀번호가 `wrong-password`면 `UNAUTHORIZED`
 * - 가입: 새 매장 빈 상태(기본 카테고리 6개)로 DB를 바꿔요. 이메일이 `taken@example.com`이면 `CONFLICT`
 * - 로그아웃: 쿠키를 `signed-out`으로 남겨요 (쿠키가 없으면 로그인된 상태로 보기 때문)
 * - me: 쿠키로 판정 (`isSignedIn`)
 * - 시도 제한: 로그인 실패·가입이 한도를 넘으면 `TOO_MANY_REQUESTS` (api와 같은 domain 규칙, IP는 하나로 봐요)
 */
export const authHandlers = [
  http.post("*/api/v1/auth/login", async ({ request }) => {
    const parsed = parseWith(LoginInputSchema, await readJson(request));
    if (!parsed.ok) return parsed.response;
    const attempt = getAuthAttempts().beginLogin(MOCK_CLIENT_IP, parsed.data.email);
    if (!attempt.ok) return tooManyAttempts(attempt);
    if (parsed.data.password === MOCK_WRONG_PASSWORD) {
      attempt.finish("failure");
      return errorResponse("UNAUTHORIZED", { message: ERR.LOGIN_FAILED });
    }
    attempt.finish("success");
    return sessionResponse(parsed.data.email, 200);
  }),

  http.post("*/api/v1/auth/signup", async ({ request }) => {
    const parsed = parseWith(SignupInputSchema, await readJson(request));
    if (!parsed.ok) return parsed.response;
    const attempt = getAuthAttempts().beginSignup(MOCK_CLIENT_IP);
    if (!attempt.ok) return tooManyAttempts(attempt);
    attempt.finish("success");
    const { email, storeName, businessType } = parsed.data;
    if (email === MOCK_TAKEN_EMAIL) {
      return errorResponse("CONFLICT", { message: ERR.CONFLICT_EMAIL });
    }
    setMockScenario("empty");
    const db = getDb();
    db.store = { ...db.store, name: storeName, businessType };
    return sessionResponse(email, 201);
  }),

  http.post(
    "*/api/v1/auth/logout",
    () =>
      new HttpResponse(null, {
        status: 204,
        headers: { "set-cookie": sessionCookie(SIGNED_OUT_SESSION) },
      }),
  ),

  http.get("*/api/v1/auth/me", ({ request }) => {
    const cookie = readSessionCookie(request);
    if (!isSignedIn(cookie)) return errorResponse("UNAUTHORIZED");
    return HttpResponse.json(toSession(emailFromCookie(cookie), getDb().store));
  }),
];
