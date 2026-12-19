import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Response } from "express";

import { PrismaService } from "../prisma/prisma.service";
import { DomainError } from "../shared/domain-error";
import type { AuthenticatedRequest } from "./current-auth.decorator";
import { IS_PUBLIC_KEY } from "./public.decorator";
import {
  hashSessionToken,
  readSessionToken,
  SESSION_COOKIE,
  SESSION_MAX_AGE_MS,
  sessionCookieOptions,
  shouldRenewSession,
} from "./session";

/** 전역 가드: `@Public()`이 아니면 유효한 세션 쿠키가 있어야 하고, 요청에 `{ userId, storeId }`를 붙여요 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = readSessionToken(request.headers.cookie);
    if (!token) throw new DomainError("UNAUTHORIZED");

    const id = hashSessionToken(token);
    const session = await this.prisma.session.findUnique({
      where: { id },
      select: {
        userId: true,
        expiresAt: true,
        user: { select: { store: { select: { id: true } } } },
      },
    });
    if (!session) throw new DomainError("UNAUTHORIZED");
    if (session.expiresAt.getTime() <= Date.now()) {
      await this.prisma.session.deleteMany({ where: { id } });
      throw new DomainError("UNAUTHORIZED");
    }
    const storeId = session.user.store?.id;
    if (!storeId) throw new DomainError("UNAUTHORIZED");

    if (shouldRenewSession(session.expiresAt)) {
      // 슬라이딩 갱신: 하루에 한 번 정도 만료를 30일 뒤로 미루고 쿠키도 다시 내려요
      await this.prisma.session.update({
        where: { id },
        data: { expiresAt: new Date(Date.now() + SESSION_MAX_AGE_MS) },
      });
      const response = context.switchToHttp().getResponse<Response>();
      response.cookie(SESSION_COOKIE, token, {
        ...sessionCookieOptions(),
        maxAge: SESSION_MAX_AGE_MS,
      });
    }

    request.auth = { userId: session.userId, storeId };
    return true;
  }
}
