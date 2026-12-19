import { Injectable } from "@nestjs/common";

import {
  type CreateExpenseCategoryInput,
  type ExpenseCategory,
  ExpenseCategoryEntitySchema,
  type UpdateExpenseCategoryInput,
} from "@chagok/contracts";
import { checkCanArchiveCategory, checkCategoryName, nextCategorySortOrder } from "@chagok/domain";

import type { Prisma } from "../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { DomainError, unwrap } from "../shared/domain-error";

type CategoryRow = { id: string; name: string; sortOrder: number; isDefault: boolean };

function toCategory(row: CategoryRow): ExpenseCategory {
  return ExpenseCategoryEntitySchema.parse({
    id: row.id,
    name: row.name,
    sortOrder: row.sortOrder,
    isDefault: row.isDefault,
  });
}

const ACTIVE_ORDER = [{ sortOrder: "asc" }, { id: "asc" }] as const;

/**
 * 같은 매장의 카테고리 변경을 한 줄로 세워요. 이름 중복과 "마지막 하나는 보관 불가"는
 * 읽고 나서 쓰는 규칙이라 동시에 들어오면 서로의 변경을 못 봐서 어겨질 수 있어요.
 */
async function lockStore(tx: Prisma.TransactionClient, storeId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "Store" WHERE id = ${storeId} FOR UPDATE`;
}

@Injectable()
export class ExpenseCategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  /** 보관 제외, `sortOrder` 순 */
  async list(storeId: string): Promise<ExpenseCategory[]> {
    const rows = await this.prisma.expenseCategory.findMany({
      where: { storeId, archivedAt: null },
      orderBy: [...ACTIVE_ORDER],
    });
    return rows.map(toCategory);
  }

  /** 이름이 보관되지 않은 카테고리와 겹치면 `CONFLICT` */
  async create(storeId: string, input: CreateExpenseCategoryInput): Promise<ExpenseCategory> {
    return this.prisma.$transaction(async (tx) => {
      await lockStore(tx, storeId);
      const active = (
        await tx.expenseCategory.findMany({ where: { storeId, archivedAt: null } })
      ).map(toCategory);
      const name = unwrap(checkCategoryName(active, input.name));
      const row = await tx.expenseCategory.create({
        data: { storeId, name, sortOrder: nextCategorySortOrder(active) },
      });
      return toCategory(row);
    });
  }

  /** 이름 변경·표시 순서. 지출의 `categoryName`은 조회할 때 카테고리에서 읽어서 따라 바뀌어요 */
  async update(
    storeId: string,
    id: string,
    input: UpdateExpenseCategoryInput,
  ): Promise<ExpenseCategory> {
    return this.prisma.$transaction(async (tx) => {
      await lockStore(tx, storeId);
      const active = (
        await tx.expenseCategory.findMany({ where: { storeId, archivedAt: null } })
      ).map(toCategory);
      const current = active.find((category) => category.id === id);
      if (!current) throw new DomainError("NOT_FOUND");

      const name = unwrap(checkCategoryName(active, input.name ?? current.name, id));
      const row = await tx.expenseCategory.update({
        where: { id },
        data: {
          ...(input.name !== undefined && { name }),
          ...(input.sortOrder !== undefined && { sortOrder: input.sortOrder }),
        },
      });
      return toCategory(row);
    });
  }

  /** 삭제 = 보관. 마지막 하나는 보관할 수 없어요 (`CONFLICT`) */
  async archive(storeId: string, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await lockStore(tx, storeId);
      const active = (
        await tx.expenseCategory.findMany({ where: { storeId, archivedAt: null } })
      ).map(toCategory);
      if (!active.some((category) => category.id === id)) throw new DomainError("NOT_FOUND");
      unwrap(checkCanArchiveCategory(active));
      await tx.expenseCategory.update({ where: { id }, data: { archivedAt: new Date() } });
    });
  }
}
