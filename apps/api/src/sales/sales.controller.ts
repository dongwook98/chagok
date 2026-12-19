import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from "@nestjs/common";

import {
  type CreateSalesEntryInput,
  CreateSalesEntryInputSchema,
  type SalesEntry,
  type SalesList,
  type SalesListParams,
  SalesListParamsSchema,
  type SalesSummary,
  type SalesSummaryQuery,
  SalesSummaryQuerySchema,
  type UpdateSalesEntryInput,
  UpdateSalesEntryInputSchema,
} from "@chagok/contracts";

import { type AuthContext, CurrentAuth } from "../auth/current-auth.decorator";
import { ZodValidationPipe } from "../shared/zod-validation.pipe";
import { SalesService } from "./sales.service";

@Controller("sales")
export class SalesController {
  constructor(private readonly sales: SalesService) {}

  // `summary`는 `:id` 경로보다 먼저 선언해요 (GET에는 `:id`가 없지만 순서를 지켜 두어요)
  @Get("summary")
  summary(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(SalesSummaryQuerySchema)) query: SalesSummaryQuery,
  ): Promise<SalesSummary> {
    return this.sales.summarize(auth.storeId, query.date);
  }

  @Get()
  async list(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(SalesListParamsSchema)) params: SalesListParams,
  ): Promise<SalesList> {
    return { items: await this.sales.list(auth.storeId, params) };
  }

  @Post()
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(CreateSalesEntryInputSchema)) input: CreateSalesEntryInput,
  ): Promise<SalesEntry> {
    return this.sales.create(auth.storeId, input);
  }

  @Patch(":id")
  update(
    @CurrentAuth() auth: AuthContext,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(UpdateSalesEntryInputSchema)) input: UpdateSalesEntryInput,
  ): Promise<SalesEntry> {
    return this.sales.update(auth.storeId, id, input);
  }

  @Delete(":id")
  @HttpCode(204)
  async remove(@CurrentAuth() auth: AuthContext, @Param("id") id: string): Promise<void> {
    await this.sales.remove(auth.storeId, id);
  }
}
