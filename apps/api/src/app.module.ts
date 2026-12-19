import { Module } from "@nestjs/common";

import { AuthModule } from "./auth/auth.module";
import { ClosingModule } from "./closing/closing.module";
import { HealthController } from "./health/health.controller";
import { PrismaModule } from "./prisma/prisma.module";
import { StoreModule } from "./store/store.module";

@Module({
  imports: [PrismaModule, AuthModule, StoreModule, ClosingModule],
  controllers: [HealthController],
})
export class AppModule {}
