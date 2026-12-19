import { Module } from "@nestjs/common";

import { ActivitiesModule } from "./activities/activities.module";
import { AuthModule } from "./auth/auth.module";
import { DashboardModule } from "./dashboard/dashboard.module";
import { HealthController } from "./health/health.controller";
import { PrismaModule } from "./prisma/prisma.module";
import { StoreModule } from "./store/store.module";

@Module({
  imports: [PrismaModule, AuthModule, StoreModule, DashboardModule, ActivitiesModule],
  controllers: [HealthController],
})
export class AppModule {}
