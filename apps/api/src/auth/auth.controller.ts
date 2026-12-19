import { Body, Controller, Get, HttpCode, Post, Req, Res } from "@nestjs/common";
import type { CookieOptions, Request, Response } from "express";

import {
  type LoginInput,
  LoginInputSchema,
  type Session,
  type SignupInput,
  SignupInputSchema,
} from "@chagok/contracts";

import { ZodValidationPipe } from "../shared/zod-validation.pipe";
import { AuthService } from "./auth.service";
import { type AuthContext, CurrentAuth } from "./current-auth.decorator";
import { Public } from "./public.decorator";
import { readSessionToken, SESSION_COOKIE, SESSION_MAX_AGE_MS } from "./session";

function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
  };
}

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post("signup")
  async signup(
    @Body(new ZodValidationPipe(SignupInputSchema)) input: SignupInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Session> {
    const { session, token } = await this.auth.signup(input);
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions(), maxAge: SESSION_MAX_AGE_MS });
    return session;
  }

  @Public()
  @Post("login")
  @HttpCode(200)
  async login(
    @Body(new ZodValidationPipe(LoginInputSchema)) input: LoginInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<Session> {
    const { session, token } = await this.auth.login(input);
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
