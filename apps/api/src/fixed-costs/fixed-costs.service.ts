import { Injectable } from "@nestjs/common";

import {
  type CreateFixedCostInput,
  type FixedCost,
  FixedCostSchema,
  type UpdateFixedCostInput,
} from "@chagok/contracts";

import { PrismaService } from "../prisma/prisma.service";
import { DomainError } from "../shared/domain-error";
import { bigintToNumber, numberToBigint } from "../shared/serialize";

type FixedCostRow = { id: string; name: string; amount: bigint };

const SELECT = { id: true, name: true, amount: true } as const;

function toFixedCost(row: FixedCostRow): FixedCost {
  return FixedCostSchema.parse({ id: row.id, name: row.name, amount: bigintToNumber(row.amount) });
}

@Injectable()
export class FixedCostsService {
  constructor(private readonly prisma: PrismaService) {}

  /** 보관 제외, 등록한 순서 (같은 시각이면 id 순) */
  async list(storeId: string): Promise<FixedCost[]> {
    const rows = await this.prisma.fixedCost.findMany({
      where: { storeId, archivedAt: null },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: SELECT,
    });
    return rows.map(toFixedCost);
  }

  /** 이름은 겹쳐도 돼요 (이미 `trim`된 값이 들어와요) */
  async create(storeId: string, input: CreateFixedCostInput): Promise<FixedCost> {
    const row = await this.prisma.fixedCost.create({
      data: { storeId, name: input.name, amount: numberToBigint(input.amount) },
      select: SELECT,
    });
    return toFixedCost(row);
  }

  /**
   * 보낸 필드만 바꿔요. 금액을 바꾸면 이번 달 1일부터 적용되고 이력은 남기지 않아요.
   * 없거나 보관됐거나 다른 매장의 id는 쓰기 자체가 매장·보관 조건으로 걸러서 `NOT_FOUND`예요.
   */
  async update(storeId: string, id: string, input: UpdateFixedCostInput): Promise<FixedCost> {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.fixedCost.updateMany({
        where: { id, storeId, archivedAt: null },
        data: {
          ...(input.name !== undefined && { name: input.name }),
          ...(input.amount !== undefined && { amount: numberToBigint(input.amount) }),
        },
      });
      if (count === 0) throw new DomainError("NOT_FOUND");
      // updateMany는 행을 돌려주지 않아서 다시 읽어요
      const row = await tx.fixedCost.findUniqueOrThrow({ where: { id }, select: SELECT });
      return toFixedCost(row);
    });
  }

  /** 삭제 = 보관 */
  async archive(storeId: string, id: string): Promise<void> {
    const { count } = await this.prisma.fixedCost.updateMany({
      where: { id, storeId, archivedAt: null },
      data: { archivedAt: new Date() },
    });
    if (count === 0) throw new DomainError("NOT_FOUND");
  }
}
