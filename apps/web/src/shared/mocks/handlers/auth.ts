import { http, HttpResponse } from "msw";

import {
  DEMO_ACCOUNT_EMAIL,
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

/** 쿠키 없이 들어온 기본 사장님 (M1 기본값은 로그인된 상태) */
export const DEFAULT_OWNER_EMAIL = "owner@example.com";
/** 목업에서 로그인 실패를 보고 싶을 때 쓰는 비밀번호 (스크린샷·테스트용) */
export const MOCK_WRONG_PASSWORD = "wrong-password";
/** 목업에서 이메일 중복을 보고 싶을 때 쓰는 이메일 */
export const MOCK_TAKEN_EMAIL = "taken@example.com";

const SESSION_PREFIX = "mock.";
/** 둘러보기 세션 쿠키 값의 접두사. 이메일이 아니라 이 접두사로 읽기 전용을 판단해요 (일반 로그인은 데모 이메일이어도 쓸 수 있어요) */
const DEMO_SESSION_PREFIX = "mock-demo.";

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

/** 쿠키 값이 둘러보기 세션인지. 읽기 전용 차단(`middleware`)과 `GET /auth/me`가 같이 써요 */
export function isDemoSessionCookie(value: string | undefined): boolean {
  return value?.startsWith(DEMO_SESSION_PREFIX) ?? false;
}

/**
 * 비밀번호로 `demo@chagok.app`에 로그인하면 둘러보기 세션인지. api는 `DEMO_ENABLED=1`일 때만 그래요.
 * 목업은 기본이 켜짐이고(브라우저엔 환경 변수가 없어요), `DEMO_ENABLED=0`인 목업 서버(parity의 일반 api와 짝)에서만 꺼져요.
 * `/auth/demo`로 들어온 세션은 이 설정과 상관없이 항상 둘러보기예요.
 */
function isDemoLogin(email: string): boolean {
  return process.env.DEMO_ENABLED !== "0" && email.toLowerCase() === DEMO_ACCOUNT_EMAIL;
}

/** 요청의 세션 쿠키가 둘러보기 세션인지 */
export function isDemoRequest(request: Request): boolean {
  return isDemoSessionCookie(readSessionCookie(request));
}

function emailFromCookie(value: string | undefined): string {
  const prefix = isDemoSessionCookie(value) ? DEMO_SESSION_PREFIX : SESSION_PREFIX;
  if (!value?.startsWith(prefix)) return DEFAULT_OWNER_EMAIL;
  try {
    return decodeURIComponent(value.slice(prefix.length)) || DEFAULT_OWNER_EMAIL;
  } catch {
    return DEFAULT_OWNER_EMAIL;
  }
}

function toSession(email: string, store: Store, isDemo: boolean): Session {
  return SessionSchema.parse({
    user: { id: "u_1", email },
    store: { id: store.id, name: store.name, businessType: store.businessType },
    isDemo,
  });
}

function sessionResponse(email: string, status: number, isDemo = false): Response {
  const prefix = isDemo ? DEMO_SESSION_PREFIX : SESSION_PREFIX;
  return HttpResponse.json(toSession(email, getDb().store, isDemo), {
    status,
    headers: { "set-cookie": sessionCookie(`${prefix}${encodeURIComponent(email)}`) },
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
 * - 가입: 새 매장 빈 상태(기본 카테고리 6개)로 DB를 바꿔요. 이메일이 `taken@example.com`·`demo@chagok.app`이면 `CONFLICT`
 * - 로그아웃: 쿠키를 `signed-out`으로 남겨요 (쿠키가 없으면 로그인된 상태로 보기 때문)
 * - 둘러보기(`POST /auth/demo`): 목업은 항상 켜져 있어요. 현재 목업 DB로 들어가고, 이후 쓰기는 `DEMO_READ_ONLY`
 *   (`middleware`가 막아요. api는 `DEMO_ENABLED=1`일 때만 켜져요). 비밀번호로 `demo@chagok.app`에 로그인해도 둘러보기예요 (`isDemoLogin`)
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
    return sessionResponse(parsed.data.email, 200, isDemoLogin(parsed.data.email));
  }),

  http.post("*/api/v1/auth/signup", async ({ request }) => {
    const parsed = parseWith(SignupInputSchema, await readJson(request));
    if (!parsed.ok) return parsed.response;
    const attempt = getAuthAttempts().beginSignup(MOCK_CLIENT_IP);
    if (!attempt.ok) return tooManyAttempts(attempt);
    attempt.finish("success");
    const { email, storeName, businessType } = parsed.data;
    // 둘러보기 계정은 가입으로 만들 수 없어요 (api와 같아요)
    if (email.toLowerCase() === DEMO_ACCOUNT_EMAIL) {
      return errorResponse("CONFLICT", {
        message: ERR.CONFLICT_EMAIL,
        details: [{ path: ["email"], message: ERR.CONFLICT_EMAIL }],
      });
    }
    if (email === MOCK_TAKEN_EMAIL) {
      return errorResponse("CONFLICT", { message: ERR.CONFLICT_EMAIL });
    }
    setMockScenario("empty");
    const db = getDb();
    db.store = { ...db.store, name: storeName, businessType };
    return sessionResponse(email, 201);
  }),

  http.post("*/api/v1/auth/demo", () => {
    const attempt = getAuthAttempts().beginDemo(MOCK_CLIENT_IP);
    if (!attempt.ok) return tooManyAttempts(attempt);
    attempt.finish("success");
    return sessionResponse(DEMO_ACCOUNT_EMAIL, 200, true);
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
    return HttpResponse.json(
      toSession(emailFromCookie(cookie), getDb().store, isDemoSessionCookie(cookie)),
    );
  }),
];
