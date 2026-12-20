import { Body, Controller, Get, HttpCode, Post, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";

import {
  type LoginInput,
  LoginInputSchema,
  type Session,
  type SignupInput,
  SignupInputSchema,
} from "@chagok/contracts";
import {
  type AttemptOutcome,
  type AuthAttempt,
  AuthAttemptLimiter,
  ERROR_STATUS,
} from "@chagok/domain";

import { isDemoEnabled } from "../demo/demo";
import { DomainError, TooManyAttemptsError } from "../shared/domain-error";
import { ZodValidationPipe } from "../shared/zod-validation.pipe";
import { AuthService } from "./auth.service";
import { clientIp } from "./client-ip";
import { type AuthContext, CurrentAuth } from "./current-auth.decorator";
import { Public } from "./public.decorator";
import {
  readSessionToken,
  SESSION_COOKIE,
  SESSION_MAX_AGE_MS,
  sessionCookieOptions as cookieOptions,
} from "./session";

/**
 * 오류를 시도 결과로: 4xx `DomainError`(로그인 `UNAUTHORIZED`, 가입 `CONFLICT`)만 실패로 세요.
 * DB 장애 같은 서버 오류는 사용자 탓이 아니라서 세지 않아요 (복구 뒤 맞는 비밀번호가 막히지 않게).
 */
function outcomeOf(error: unknown): AttemptOutcome {
  return error instanceof DomainError && ERROR_STATUS[error.code] < 500 ? "failure" : "error";
}

/**
 * 시도 제한을 통과한 요청만 `run`을 돌려요 (scrypt보다 먼저 막아요). 결과를 limiter에 알려줘요.
 * 막히면 `429 TOO_MANY_REQUESTS` + `Retry-After` (API-SPEC 3)
 */
async function limited<T>(attempt: AuthAttempt, run: () => Promise<T>): Promise<T> {
  if (!attempt.ok) throw new TooManyAttemptsError(attempt.retryAfterMs);
  try {
    const result = await run();
    attempt.finish("success");
    return result;
  } catch (error) {
    attempt.finish(outcomeOf(error));
    throw error;
  }
}

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly attempts: AuthAttemptLimiter,
  ) {}

  @Public()
  @Post("signup")
  async signup(
    @Body(new ZodValidationPipe(SignupInputSchema)) input: SignupInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Session> {
    const { session, token } = await limited(this.attempts.beginSignup(clientIp(req)), () =>
      this.auth.signup(input),
    );
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions(), maxAge: SESSION_MAX_AGE_MS });
    return session;
  }

  @Public()
  @Post("login")
  @HttpCode(200)
  async login(
    @Body(new ZodValidationPipe(LoginInputSchema)) input: LoginInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Session> {
    const { session, token } = await limited(
      this.attempts.beginLogin(clientIp(req), input.email),
      () => this.auth.login(input),
    );
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions(), maxAge: SESSION_MAX_AGE_MS });
    return session;
  }

  /**
   * 가입 없이 둘러보기: 비밀번호 없이 시드 데이터가 든 데모 계정으로 들어가요 (읽기 전용 세션).
   * `DEMO_ENABLED=1`이 아니면 404예요 (시도 한도도 쓰지 않아요).
   */
  @Public()
  @Post("demo")
  @HttpCode(200)
  async demo(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<Session> {
    if (!isDemoEnabled()) throw new DomainError("NOT_FOUND");
    const { session, token } = await limited(this.attempts.beginDemo(clientIp(req)), () =>
      this.auth.demoLogin(),
    );
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions(), maxAge: SESSION_MAX_AGE_MS });
    return session;
  }

  /** 세션이 없거나 만료돼도 쿠키를 지우고 204 (클라이언트가 만료 처리 때 불러요) */
  @Public()
  @Post("logout")
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(readSessionToken(req.headers.cookie));
    res.clearCookie(SESSION_COOKIE, cookieOptions());
  }

  @Get("me")
  me(@CurrentAuth() auth: AuthContext): Promise<Session> {
    return this.auth.me(auth.userId);
  }
}
