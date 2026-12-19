export const ROUTES = {
  login: "/login",
  signup: "/signup",
  dashboard: "/dashboard",
  sales: "/sales",
  expenses: "/expenses",
  inventory: "/inventory",
  closing: "/closing",
  settings: "/settings",
} as const;

export {
  ANNOUNCE,
  BTN,
  CLOSING,
  CMP,
  CONFIRM,
  EMPTY,
  ERR,
  LABEL,
  NAV,
  QUICK,
  SALES,
  SETTINGS,
  STOCK,
  TEXT,
  TOAST,
  VAL,
} from "./copy";
export { DARK_TOKENS, LIGHT_TOKENS, type TokenName } from "./tokens";

/**
 * API 서버 주소 (서버 전용 env, NEXT_PUBLIC 아님). 서버 fetch와 rewrites의 대상이에요.
 * 브라우저 번들에서는 읽히지 않고, 브라우저는 같은 출처 `/api/v1`을 불러요.
 */
export const API_ORIGIN = process.env.API_ORIGIN ?? "http://localhost:4000";

/** 인증 (AUTH 슬라이스) */
export { isSignedIn, SESSION_COOKIE, SESSION_EXPIRED_PARAM, SIGNED_OUT_SESSION } from "./auth";
export { AUTH } from "./copy";
