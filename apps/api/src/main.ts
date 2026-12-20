import "reflect-metadata";

import { existsSync } from "node:fs";

import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";

import { AppModule } from "./app.module";
import { API_PREFIX, configureApp } from "./app.setup";

// 로컬은 apps/api/.env를 읽고, 배포·CI는 환경 변수를 바로 넣어요 (이미 있는 값은 덮어쓰지 않아요)
if (existsSync(".env")) process.loadEnvFile(".env");

/**
 * 프록시 뒤에 배포할 때 `TRUST_PROXY`로 express `trust proxy`를 켜요 (로그인 시도 제한이 `X-Forwarded-For`의 원래 IP를 써요).
 * 숫자면 믿을 프록시 단계 수(예: `1`), 아니면 express가 받는 값 그대로(`loopback` 등). 비우면 꺼요.
 */
function trustProxySetting(value: string | undefined): number | string | undefined {
  if (!value) return undefined;
  return /^\d+$/.test(value) ? Number(value) : value;
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const trustProxy = trustProxySetting(process.env.TRUST_PROXY);
  if (trustProxy !== undefined) app.set("trust proxy", trustProxy);
  configureApp(app);
  app.enableShutdownHooks();
  const port = Number(process.env.API_PORT ?? 4001);
  await app.listen(port);
  new Logger("Bootstrap").log(`api가 http://localhost:${port}/${API_PREFIX} 에서 떠 있어요`);
}

void bootstrap();
