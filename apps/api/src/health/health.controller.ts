import { Controller, Get } from "@nestjs/common";

import { type Health, HealthSchema } from "@chagok/contracts";

import { Public } from "../auth/public.decorator";
import { PrismaService } from "../prisma/prisma.service";

@Public()
@Controller("health")
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * 서버와 DB가 살아 있는지 확인해요 (`GET /api/v1/health`). 가동률 감시와 컨테이너 HEALTHCHECK가 불러요.
   * DB에 닿지 않으면 쿼리가 던진 예외가 `INTERNAL` 500이 돼요. 응답은 contracts `HealthSchema`로 한 번 더 검증해요
   */
  @Get()
  async check(): Promise<Health> {
    await this.prisma.$queryRaw`SELECT 1`;
    return HealthSchema.parse({ ok: true, serverTime: new Date().toISOString() });
  }
}
