import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common";

import {
  type CloseDayInput,
  CloseDayInputSchema,
  type Closing,
  type IsoDate,
  IsoDateSchema,
} from "@chagok/contracts";

import { type AuthContext, CurrentAuth } from "../auth/current-auth.decorator";
import { ZodValidationPipe } from "../shared/zod-validation.pipe";
import { ClosingsService } from "./closings.service";

const DatePipe = new ZodValidationPipe(IsoDateSchema);

@Controller("closings")
export class ClosingsController {
  constructor(private readonly closings: ClosingsService) {}

  @Get(":date")
  get(@CurrentAuth() auth: AuthContext, @Param("date", DatePipe) date: IsoDate): Promise<Closing> {
    return this.closings.get(auth.storeId, date);
  }

  @Post(":date")
  @HttpCode(200)
  close(
    @CurrentAuth() auth: AuthContext,
    @Param("date", DatePipe) date: IsoDate,
    @Body(new ZodValidationPipe(CloseDayInputSchema)) input: CloseDayInput,
  ): Promise<Closing> {
    return this.closings.close(auth.storeId, date, input);
  }

  @Post(":date/reopen")
  @HttpCode(200)
  reopen(
    @CurrentAuth() auth: AuthContext,
    @Param("date", DatePipe) date: IsoDate,
  ): Promise<Closing> {
    return this.closings.reopen(auth.storeId, date);
  }
}
