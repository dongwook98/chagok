import { Module } from "@nestjs/common";

import { AuthModule } from "./auth/auth.module";
import { ClosingsModule } from "./closings/closings.module";
import { ExpenseCategoriesModule } from "./expense-categories/expense-categories.module";
import { ExpensesModule } from "./expenses/expenses.module";
import { HealthController } from "./health/health.controller";
import { InventoryModule } from "./inventory/inventory.module";
import { PrismaModule } from "./prisma/prisma.module";
import { SalesModule } from "./sales/sales.module";
import { StoreModule } from "./store/store.module";

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    StoreModule,
    SalesModule,
    ExpensesModule,
    ExpenseCategoriesModule,
    InventoryModule,
    ClosingsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
