import { Controller, Get } from "@nestjs/common";

import { type Health, HealthSchema } from "@chagok/contracts";

import { Public } from "../auth/public.decorator";

@Public()
@Controller("health")
export class HealthController {
  /** 서버가 떠 있는지 확인해요 (`GET /api/v1/health`). 응답은 contracts `HealthSchema`로 한 번 더 검증해요 */
  @Get()
  check(): Health {
    return HealthSchema.parse({ ok: true, serverTime: new Date().toISOString() });
  }
}
