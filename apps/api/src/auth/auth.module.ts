import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";

import { AuthAttemptLimiter } from "@chagok/domain";

import { DemoModule } from "../demo/demo.module";
import { AuthController } from "./auth.controller";
import { AuthGuard } from "./auth.guard";
import { AuthService } from "./auth.service";

/**
 * 모든 엔드포인트를 기본으로 보호하는 전역 가드를 등록해요 (공개는 `@Public()`).
 * 로그인·가입 시도 제한(`AuthAttemptLimiter`)은 프로세스 메모리에 있어요. e2e는 이 provider를 바꿔 한도를 조절해요.
 */
@Module({
  imports: [DemoModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    { provide: AuthAttemptLimiter, useFactory: () => new AuthAttemptLimiter() },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AuthModule {}
