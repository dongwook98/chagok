import { Body, Controller, Get, Patch } from "@nestjs/common";

import { type Store, type UpdateStoreInput, UpdateStoreInputSchema } from "@chagok/contracts";

import { type AuthContext, CurrentAuth } from "../auth/current-auth.decorator";
import { ZodValidationPipe } from "../shared/zod-validation.pipe";
import { StoreService } from "./store.service";

@Controller("store")
export class StoreController {
  constructor(private readonly store: StoreService) {}

  @Get()
  get(@CurrentAuth() auth: AuthContext): Promise<Store> {
    return this.store.get(auth.storeId);
  }

  @Patch()
  update(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(UpdateStoreInputSchema)) input: UpdateStoreInput,
  ): Promise<Store> {
    return this.store.update(auth.storeId, input);
  }
}
