import type { Type } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";

import {
  AUTH_ATTEMPT_POLICIES,
  AuthAttemptLimiter,
  type AuthAttemptPolicies,
} from "@chagok/domain";

import { AppModule } from "../../src/app.module";
import { configureApp } from "../../src/app.setup";
import { PrismaService } from "../../src/prisma/prisma.service";

export type TestApp = {
  app: NestExpressApplication;
  prisma: PrismaService;
};

/**
 * e2e 기본 시도 한도. 테스트 파일마다 같은 IP(127.0.0.1)로 가입을 수십 번 해서 실제 한도면 막혀요.
 * 시도 제한 자체는 `auth-rate-limit.e2e.test.ts`가 실제 한도(`AUTH_ATTEMPT_POLICIES`)로 확인해요.
 */
const RELAXED_POLICIES: AuthAttemptPolicies = {
  loginPerAccount: { ...AUTH_ATTEMPT_POLICIES.loginPerAccount, limit: 10_000 },
  loginPerIp: { ...AUTH_ATTEMPT_POLICIES.loginPerIp, limit: 10_000 },
  signupPerIp: { ...AUTH_ATTEMPT_POLICIES.signupPerIp, limit: 10_000 },
  demoPerIp: { ...AUTH_ATTEMPT_POLICIES.demoPerIp, limit: 10_000 },
};

export type TestAppOptions = {
  /** 테스트에서만 쓰는 컨트롤러 */
  controllers?: Type<unknown>[];
  /** 로그인·가입 시도 한도. 기본은 사실상 제한 없음 */
  authAttemptPolicies?: AuthAttemptPolicies;
};

/**
 * 실제 `AppModule`(테스트 DB 연결)로 앱을 만들어요. `main.ts`와 같은 `configureApp`을 거쳐서
 * 경로 접두사·오류 필터가 똑같이 붙어요.
 */
export async function createTestApp(options: TestAppOptions = {}): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers ?? [],
  })
    .overrideProvider(AuthAttemptLimiter)
    .useValue(new AuthAttemptLimiter(options.authAttemptPolicies ?? RELAXED_POLICIES))
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  app.useLogger(false); // 오류 경로 테스트가 로그로 시끄럽지 않게 해요
  configureApp(app);
  await app.init();
  return { app, prisma: app.get(PrismaService) };
}
