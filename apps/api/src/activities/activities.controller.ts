import { Controller, Get, Query } from "@nestjs/common";

import {
  type ActivitiesQuery,
  ActivitiesQuerySchema,
  type ActivityPage,
  ActivityPageSchema,
} from "@chagok/contracts";

import { type AuthContext, CurrentAuth } from "../auth/current-auth.decorator";
import { ZodValidationPipe } from "../shared/zod-validation.pipe";
import { ActivitiesService } from "./activities.service";

@Controller("activities")
export class ActivitiesController {
  constructor(private readonly activities: ActivitiesService) {}

  @Get()
  async list(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(ActivitiesQuerySchema)) query: ActivitiesQuery,
  ): Promise<ActivityPage> {
    return ActivityPageSchema.parse(await this.activities.list(auth.storeId, query));
  }
}
