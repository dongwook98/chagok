import { Body, Controller, Get, HttpCode, Post, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";

import {
  type LoginInput,
  LoginInputSchema,
  type Session,
  type SignupInput,
  SignupInputSchema,
} from "@chagok/contracts";
import { type AuthAttempt, AuthAttemptLimiter } from "@chagok/domain";

import { TooManyAttemptsError } from "../shared/domain-error";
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
 * 시도 제한을 통과한 요청만 `run`을 돌려요 (scrypt보다 먼저 막아요). 성공 여부를 limiter에 알려줘요.
 * 막히면 `429 TOO_MANY_REQUESTS` + `Retry-After` (API-SPEC 3)
 */
async function limited<T>(attempt: AuthAttempt, run: () => Promise<T>): Promise<T> {
  if (!attempt.ok) throw new TooManyAttemptsError(attempt.retryAfterMs);
  let succeeded = false;
  try {
    const result = await run();
    succeeded = true;
    return result;
  } finally {
    attempt.finish(succeeded);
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
