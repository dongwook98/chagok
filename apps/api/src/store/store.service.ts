import { Injectable } from "@nestjs/common";

import { type Store, StoreSchema, type UpdateStoreInput } from "@chagok/contracts";
import { applyStoreUpdate } from "@chagok/domain";

import { PrismaService } from "../prisma/prisma.service";
import { DomainError } from "../shared/domain-error";
import { bigintToNumber, numberToBigint } from "../shared/serialize";

const SELECT = {
  id: true,
  name: true,
  businessType: true,
  taxType: true,
  defaultStartingCash: true,
} as const;

type StoreRow = {
  id: string;
  name: string;
  businessType: Store["businessType"];
  taxType: Store["taxType"];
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
      // 보낸 필드만 써요. 안 보낸 필드까지 쓰면 동시 PATCH가 서로의 변경을 되돌려요
      data: {
        ...(input.name !== undefined && { name: next.name }),
        ...(input.businessType !== undefined && { businessType: next.businessType }),
        ...(input.taxType !== undefined && { taxType: next.taxType }),
        ...(input.defaultStartingCash !== undefined && {
          defaultStartingCash: numberToBigint(next.defaultStartingCash),
        }),
      },
      select: SELECT,
    });
    return toStore(row);
  }
}
