import { Module } from "@nestjs/common";

import { AuthModule } from "./auth/auth.module";
import { HealthController } from "./health/health.controller";
import { PrismaModule } from "./prisma/prisma.module";
import { StoreModule } from "./store/store.module";

@Module({
  imports: [PrismaModule, AuthModule, StoreModule],
  controllers: [HealthController],
})
export class AppModule {}
