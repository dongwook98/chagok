import { Module } from "@nestjs/common";

import { ActivitiesModule } from "./activities/activities.module";
import { AuthModule } from "./auth/auth.module";
import { ClosingsModule } from "./closings/closings.module";
import { DashboardModule } from "./dashboard/dashboard.module";
import { ExpenseCategoriesModule } from "./expense-categories/expense-categories.module";
import { ExpensesModule } from "./expenses/expenses.module";
import { FixedCostsModule } from "./fixed-costs/fixed-costs.module";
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
    FixedCostsModule,
    InventoryModule,
    ClosingsModule,
    DashboardModule,
    ActivitiesModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
