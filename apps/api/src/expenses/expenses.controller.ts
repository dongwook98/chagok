import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from "@nestjs/common";

import {
  type CreateExpenseInput,
  CreateExpenseInputSchema,
  type Expense,
  type ExpenseList,
  type ExpenseListParams,
  ExpenseListParamsSchema,
  type UpdateExpenseInput,
  UpdateExpenseInputSchema,
} from "@chagok/contracts";

import { type AuthContext, CurrentAuth } from "../auth/current-auth.decorator";
import { ZodValidationPipe } from "../shared/zod-validation.pipe";
import { ExpensesService } from "./expenses.service";

@Controller("expenses")
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get()
  async list(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(ExpenseListParamsSchema)) params: ExpenseListParams,
  ): Promise<ExpenseList> {
    return { items: await this.expenses.list(auth.storeId, params) };
  }

  @Post()
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(CreateExpenseInputSchema)) input: CreateExpenseInput,
  ): Promise<Expense> {
    return this.expenses.create(auth.storeId, input);
  }

  @Patch(":id")
  update(
    @CurrentAuth() auth: AuthContext,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(UpdateExpenseInputSchema)) input: UpdateExpenseInput,
  ): Promise<Expense> {
    return this.expenses.update(auth.storeId, id, input);
  }

  @Delete(":id")
  @HttpCode(204)
  async remove(@CurrentAuth() auth: AuthContext, @Param("id") id: string): Promise<void> {
    await this.expenses.remove(auth.storeId, id);
  }
}
