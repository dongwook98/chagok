import { z } from "zod";

import { BUSINESS_TYPES, StoreSchema } from "./store.contract";
import { VAL } from "./validation";

/** 세션 쿠키 이름 (ARCHITECTURE 8). M1 목업·Next proxy·M2 API가 같은 이름을 써요 */
export const SESSION_COOKIE = "chagok_session";

/**
 * 둘러보기(데모) 계정의 이메일. 개발 시드·api·목업이 같은 값을 써요.
 * 지표 집계에서 이 계정은 제외해요 (DATA-MODEL 3.10.1).
 */
export const DEMO_ACCOUNT_EMAIL = "demo@chagok.app";

/** 이메일: 앞뒤 공백을 지우고 형식 확인 */
export const EmailInputSchema = z
  .string({ error: VAL.email.required })
  .trim()
  .min(1, { error: VAL.email.required })
  .pipe(z.email({ error: VAL.email.format }));

/** 로그인 비밀번호: 필수만 (규칙은 가입에서만 확인해요) */
const LoginPasswordSchema = z
  .string({ error: VAL.password.required })
  .min(1, { error: VAL.password.required });

/** 가입 비밀번호: 8자 이상 */
export const SIGNUP_PASSWORD_MIN = 8;
const SignupPasswordSchema = LoginPasswordSchema.min(SIGNUP_PASSWORD_MIN, {
  error: VAL.password.min,
});

/** 매장 이름: 앞뒤 공백 제외 1~30자 */
export const StoreNameInputSchema = z
  .string({ error: VAL.storeName.required })
  .trim()
  .min(1, { error: VAL.storeName.required })
  .max(30, { error: VAL.storeName.max });

/** `POST /auth/login` 요청 */
export const LoginInputSchema = z.object({
  email: EmailInputSchema,
  password: LoginPasswordSchema,
});
export type LoginInput = z.infer<typeof LoginInputSchema>;

/** `POST /auth/signup` 요청 */
export const SignupInputSchema = z.object({
  email: EmailInputSchema,
  password: SignupPasswordSchema,
  storeName: StoreNameInputSchema,
  businessType: z.enum(BUSINESS_TYPES, { error: VAL.businessType.required }),
});
export type SignupInput = z.infer<typeof SignupInputSchema>;

/** 사용자 (DATA-MODEL 3.1). 비밀번호 해시·생성 시각은 응답에 싣지 않아요 */
export const UserSchema = z.object({
  id: z.string().min(1),
  email: z.email(),
});
export type User = z.infer<typeof UserSchema>;

/** 로그인·가입·둘러보기·`GET /auth/me` 응답 (API-SPEC 3). `isDemo`면 읽기 전용 둘러보기 세션이에요 */
export const SessionSchema = z.object({
  user: UserSchema,
  store: StoreSchema.pick({ id: true, name: true, businessType: true }),
  isDemo: z.boolean(),
});
export type Session = z.infer<typeof SessionSchema>;
