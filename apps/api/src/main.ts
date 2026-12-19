import "reflect-metadata";

import { existsSync } from "node:fs";

import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";

import { AppModule } from "./app.module";
import { API_PREFIX, configureApp } from "./app.setup";

// 로컬은 apps/api/.env를 읽고, 배포·CI는 환경 변수를 바로 넣어요 (이미 있는 값은 덮어쓰지 않아요)
if (existsSync(".env")) process.loadEnvFile(".env");

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  app.enableShutdownHooks();
  const port = Number(process.env.API_PORT ?? 4001);
  await app.listen(port);
  new Logger("Bootstrap").log(`api가 http://localhost:${port}/${API_PREFIX} 에서 떠 있어요`);
}

void bootstrap();
