import type { INestApplication } from "@nestjs/common";

import { AllExceptionsFilter } from "./shared/all-exceptions.filter";

export const API_PREFIX = "api/v1";

/** 서버(`main.ts`)와 e2e 테스트가 같은 설정으로 앱을 꾸미도록 한 곳에 둬요 */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalFilters(new AllExceptionsFilter());
}
