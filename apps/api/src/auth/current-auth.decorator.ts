import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { Request } from "express";

/** 가드가 요청에 붙이는 현재 사용자·매장. 모든 쿼리는 이 `storeId`로 범위를 제한해요 */
export type AuthContext = { userId: string; storeId: string };

export type AuthenticatedRequest = Request & { auth?: AuthContext };

/** `@CurrentAuth() auth: AuthContext` — 공개 엔드포인트에서는 쓰지 않아요 */
export const CurrentAuth = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const auth = context.switchToHttp().getRequest<AuthenticatedRequest>().auth;
  if (!auth) throw new Error("CurrentAuth는 인증된 엔드포인트에서만 쓸 수 있어요");
  return auth;
});
