import { Module } from "@nestjs/common";

import { AuthModule } from "./auth/auth.module";
import { ClosingsModule } from "./closings/closings.module";
import { HealthController } from "./health/health.controller";
import { PrismaModule } from "./prisma/prisma.module";
import { StoreModule } from "./store/store.module";

@Module({
  imports: [PrismaModule, AuthModule, StoreModule, ClosingsModule],
  controllers: [HealthController],
})
export class AppModule {}
