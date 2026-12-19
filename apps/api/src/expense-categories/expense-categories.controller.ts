import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from "@nestjs/common";

import {
  type CreateExpenseCategoryInput,
  CreateExpenseCategoryInputSchema,
  type ExpenseCategory,
  type ExpenseCategoryList,
  type UpdateExpenseCategoryInput,
  UpdateExpenseCategoryInputSchema,
} from "@chagok/contracts";

import { type AuthContext, CurrentAuth } from "../auth/current-auth.decorator";
import { ZodValidationPipe } from "../shared/zod-validation.pipe";
import { ExpenseCategoriesService } from "./expense-categories.service";

@Controller("expense-categories")
export class ExpenseCategoriesController {
  constructor(private readonly categories: ExpenseCategoriesService) {}

  @Get()
  async list(@CurrentAuth() auth: AuthContext): Promise<ExpenseCategoryList> {
    return { items: await this.categories.list(auth.storeId) };
  }

  @Post()
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(CreateExpenseCategoryInputSchema))
    input: CreateExpenseCategoryInput,
  ): Promise<ExpenseCategory> {
    return this.categories.create(auth.storeId, input);
  }

  @Patch(":id")
  update(
    @CurrentAuth() auth: AuthContext,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(UpdateExpenseCategoryInputSchema))
    input: UpdateExpenseCategoryInput,
  ): Promise<ExpenseCategory> {
    return this.categories.update(auth.storeId, id, input);
  }

  @Delete(":id")
  @HttpCode(204)
  async archive(@CurrentAuth() auth: AuthContext, @Param("id") id: string): Promise<void> {
    await this.categories.archive(auth.storeId, id);
  }
}
