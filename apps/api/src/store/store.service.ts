import { Injectable } from "@nestjs/common";

import { type Store, StoreSchema, type UpdateStoreInput } from "@chagok/contracts";
import { applyStoreUpdate } from "@chagok/domain";

import { PrismaService } from "../prisma/prisma.service";
import { DomainError } from "../shared/domain-error";
import { bigintToNumber, numberToBigint } from "../shared/serialize";

const SELECT = { id: true, name: true, businessType: true, defaultStartingCash: true } as const;

type StoreRow = {
  id: string;
  name: string;
  businessType: Store["businessType"];
  defaultStartingCash: bigint;
};

function toStore(row: StoreRow): Store {
  return StoreSchema.parse({
    ...row,
    defaultStartingCash: bigintToNumber(row.defaultStartingCash),
  });
}

@Injectable()
export class StoreService {
  constructor(private readonly prisma: PrismaService) {}

  async get(storeId: string): Promise<Store> {
    const row = await this.prisma.store.findUnique({ where: { id: storeId }, select: SELECT });
    if (!row) throw new DomainError("NOT_FOUND");
    return toStore(row);
  }

  async update(storeId: string, input: UpdateStoreInput): Promise<Store> {
    const next = applyStoreUpdate(await this.get(storeId), input);
    const row = await this.prisma.store.update({
      where: { id: storeId },
      data: {
        name: next.name,
        businessType: next.businessType,
        defaultStartingCash: numberToBigint(next.defaultStartingCash),
      },
      select: SELECT,
    });
    return toStore(row);
  }
}
