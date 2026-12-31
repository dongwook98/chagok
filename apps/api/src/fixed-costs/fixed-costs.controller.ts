import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from "@nestjs/common";

import {
  type CreateFixedCostInput,
  CreateFixedCostInputSchema,
  type FixedCost,
  type FixedCostList,
  type UpdateFixedCostInput,
  UpdateFixedCostInputSchema,
} from "@chagok/contracts";

import { type AuthContext, CurrentAuth } from "../auth/current-auth.decorator";
import { ZodValidationPipe } from "../shared/zod-validation.pipe";
import { FixedCostsService } from "./fixed-costs.service";

@Controller("fixed-costs")
export class FixedCostsController {
  constructor(private readonly fixedCosts: FixedCostsService) {}

  @Get()
  async list(@CurrentAuth() auth: AuthContext): Promise<FixedCostList> {
    return { items: await this.fixedCosts.list(auth.storeId) };
  }

  @Post()
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(CreateFixedCostInputSchema)) input: CreateFixedCostInput,
  ): Promise<FixedCost> {
    return this.fixedCosts.create(auth.storeId, input);
  }

  @Patch(":id")
  update(
    @CurrentAuth() auth: AuthContext,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(UpdateFixedCostInputSchema)) input: UpdateFixedCostInput,
  ): Promise<FixedCost> {
    return this.fixedCosts.update(auth.storeId, id, input);
  }

  @Delete(":id")
  @HttpCode(204)
  async archive(@CurrentAuth() auth: AuthContext, @Param("id") id: string): Promise<void> {
    await this.fixedCosts.archive(auth.storeId, id);
  }
}
