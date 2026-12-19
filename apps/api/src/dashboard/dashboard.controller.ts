import { Controller, Get, Query } from "@nestjs/common";

import {
  type Dashboard,
  type DashboardQuery,
  DashboardQuerySchema,
  DashboardSchema,
} from "@chagok/contracts";

import { type AuthContext, CurrentAuth } from "../auth/current-auth.decorator";
import { ZodValidationPipe } from "../shared/zod-validation.pipe";
import { DashboardService } from "./dashboard.service";

@Controller("dashboard")
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  async get(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(DashboardQuerySchema)) query: DashboardQuery,
  ): Promise<Dashboard> {
    // 응답도 계약 스키마로 한 번 더 확인해요 (목업 핸들러와 같아요)
    return DashboardSchema.parse(await this.dashboard.get(auth.storeId, query));
  }
}
