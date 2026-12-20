import "reflect-metadata";

import { existsSync } from "node:fs";

import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";

import { AppModule } from "./app.module";
import { API_PREFIX, configureApp } from "./app.setup";
import { parseTrustProxy } from "./trust-proxy";

// 로컬은 apps/api/.env를 읽고, 배포·CI는 환경 변수를 바로 넣어요 (이미 있는 값은 덮어쓰지 않아요)
if (existsSync(".env")) process.loadEnvFile(".env");

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const trustProxy = parseTrustProxy(process.env.TRUST_PROXY);
  if (trustProxy !== undefined) {
    app.set("trust proxy", trustProxy);
  } else if (process.env.NODE_ENV === "production") {
    // web의 Next rewrites를 거치면 모든 요청이 Next 주소 하나로 보여서 IP별 시도 제한이 모든 사용자를 같이 막아요
    new Logger("Bootstrap").warn(
      "TRUST_PROXY가 없어요. 프록시(web의 Next rewrites·로드밸런서) 뒤라면 로그인·가입 시도 제한이 모든 사용자를 한 IP로 세요. apps/api README의 TRUST_PROXY를 확인해 주세요.",
    );
  }
  configureApp(app);
  app.enableShutdownHooks();
  const port = Number(process.env.API_PORT ?? 4001);
  await app.listen(port);
  new Logger("Bootstrap").log(`api가 http://localhost:${port}/${API_PREFIX} 에서 떠 있어요`);
}

void bootstrap();
