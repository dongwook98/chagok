import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from "@nestjs/common";

import {
  type CreateInventoryItemInput,
  CreateInventoryItemInputSchema,
  type CreateStockAdjustmentInput,
  CreateStockAdjustmentInputSchema,
  type InventoryItem,
  type InventoryItemList,
  type InventoryListParams,
  InventoryListParamsSchema,
  type UpdateInventoryItemInput,
  UpdateInventoryItemInputSchema,
} from "@chagok/contracts";

import { type AuthContext, CurrentAuth } from "../auth/current-auth.decorator";
import { ZodValidationPipe } from "../shared/zod-validation.pipe";
import { InventoryService } from "./inventory.service";

/** 재고 API (API-SPEC 9). 모든 쿼리는 현재 매장(`auth.storeId`)으로 제한해요 */
@Controller("inventory-items")
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get()
  async list(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(InventoryListParamsSchema))
    query: InventoryListParams,
  ): Promise<InventoryItemList> {
    return { items: await this.inventory.list(auth.storeId, query.lowStock) };
  }

  @Post()
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(CreateInventoryItemInputSchema)) input: CreateInventoryItemInput,
  ): Promise<InventoryItem> {
    return this.inventory.create(auth.storeId, input);
  }

  @Patch(":id")
  update(
    @CurrentAuth() auth: AuthContext,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(UpdateInventoryItemInputSchema)) input: UpdateInventoryItemInput,
  ): Promise<InventoryItem> {
    return this.inventory.update(auth.storeId, id, input);
  }

  @Delete(":id")
  @HttpCode(204)
  async archive(@CurrentAuth() auth: AuthContext, @Param("id") id: string): Promise<void> {
    await this.inventory.archive(auth.storeId, id);
  }

  @Post(":id/adjustments")
  adjust(
    @CurrentAuth() auth: AuthContext,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(CreateStockAdjustmentInputSchema))
    input: CreateStockAdjustmentInput,
  ): Promise<InventoryItem> {
    return this.inventory.adjust(auth.storeId, id, input);
  }
}
