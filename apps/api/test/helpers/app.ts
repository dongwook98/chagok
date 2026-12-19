import type { Type } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";

import { AppModule } from "../../src/app.module";
import { configureApp } from "../../src/app.setup";
import { PrismaService } from "../../src/prisma/prisma.service";

export type TestApp = {
  app: NestExpressApplication;
  prisma: PrismaService;
};

/**
 * 실제 `AppModule`(테스트 DB 연결)로 앱을 만들어요. `main.ts`와 같은 `configureApp`을 거쳐서
 * 경로 접두사·오류 필터가 똑같이 붙어요. `controllers`는 테스트에서만 쓰는 컨트롤러예요.
 */
export async function createTestApp(controllers: Type<unknown>[] = []): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers,
  }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  app.useLogger(false); // 오류 경로 테스트가 로그로 시끄럽지 않게 해요
  configureApp(app);
  await app.init();
  return { app, prisma: app.get(PrismaService) };
}
