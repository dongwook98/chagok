import { Injectable } from "@nestjs/common";

import {
  type CreateExpenseInput,
  type Expense,
  type ExpenseCategory,
  type ExpenseListParams,
  ExpenseSchema,
  type UpdateExpenseInput,
} from "@chagok/contracts";
import { applyExpenseUpdate, type CategoryLists, expenseSummary, newExpense } from "@chagok/domain";

import type { PrismaClient } from "../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { assertDaysOpen } from "../shared/closed-days";
import { DomainError, unwrap } from "../shared/domain-error";
import {
  bigintToNumber,
  businessDateToDate,
  dateToBusinessDate,
  numberToBigint,
} from "../shared/serialize";
import { lockStore } from "../shared/store-lock";

const INCLUDE = { category: { select: { name: true } } } as const;

type ExpenseRow = {
  id: string;
  businessDate: Date;
  categoryId: string;
  amount: bigint;
  memo: string | null;
  createdAt: Date;
  updatedAt: Date;
  category: { name: string };
};

function toExpense(row: ExpenseRow): Expense {
  return ExpenseSchema.parse({
    id: row.id,
    businessDate: dateToBusinessDate(row.businessDate),
    categoryId: row.categoryId,
    categoryName: row.category.name,
    amount: bigintToNumber(row.amount),
    memo: row.memo,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
}

/**
 * 이 매장의 카테고리 한 개를 domain 규칙이 읽는 모양(`CategoryLists`)으로 바꿔요.
 * 다른 매장 것이거나 없는 id는 어느 쪽에도 안 들어가서 목업과 같은 `VALIDATION_ERROR`(`categoryId`)가 돼요.
 */
async function categoryListsFor(
  db: Pick<PrismaClient, "expenseCategory">,
  storeId: string,
  categoryId: string | undefined,
): Promise<CategoryLists> {
  const lists: CategoryLists = { active: [], archived: [] };
  if (categoryId === undefined) return lists;
  const row = await db.expenseCategory.findFirst({ where: { id: categoryId, storeId } });
  if (!row) return lists;
  const category: ExpenseCategory = {
    id: row.id,
    name: row.name,
    sortOrder: row.sortOrder,
    isDefault: row.isDefault,
    vatDeductible: row.vatDeductible,
  };
  (row.archivedAt === null ? lists.active : lists.archived).push(category);
  return lists;
}

@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  /** 최신순: 영업일 → 만든 시각 → id (모두 내림차순). `categoryName` 포함 */
  async list(storeId: string, { from, to, categoryId }: ExpenseListParams): Promise<Expense[]> {
    const rows = await this.prisma.expense.findMany({
      where: {
        storeId,
        businessDate: { gte: businessDateToDate(from), lte: businessDateToDate(to) },
        ...(categoryId !== undefined && { categoryId }),
      },
      include: INCLUDE,
      orderBy: [{ businessDate: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    });
    return rows.map(toExpense);
  }

  /** 마감한 날이면 `DAY_CLOSED`, 보관됐거나 없는(다른 매장 포함) 카테고리면 `VALIDATION_ERROR` */
  async create(storeId: string, input: CreateExpenseInput): Promise<Expense> {
    return this.prisma.$transaction(async (tx) => {
      await lockStore(tx, storeId);
      await assertDaysOpen(tx, storeId, input.businessDate);
      const categories = await categoryListsFor(tx, storeId, input.categoryId);
      const draft = unwrap(newExpense(input, categories, "pending", new Date()));
      const row = await tx.expense.create({
        data: {
          storeId,
          businessDate: businessDateToDate(draft.businessDate),
          categoryId: draft.categoryId,
          amount: numberToBigint(draft.amount),
          memo: draft.memo,
        },
        include: INCLUDE,
      });
      const expense = toExpense(row);
      await tx.activity.create({
        data: {
          storeId,
          type: "expense_created",
          summary: expenseSummary(expense, "입력했어요"),
          refId: expense.id,
        },
      });
      return expense;
    });
  }

  /** 원래 날짜와 옮겨 갈 날짜가 모두 열려 있어야 해요. 카테고리를 바꿀 때만 보관 여부를 확인해요 */
  async update(storeId: string, id: string, input: UpdateExpenseInput): Promise<Expense> {
    return this.prisma.$transaction(async (tx) => {
      await lockStore(tx, storeId);
      const found = await tx.expense.findFirst({ where: { id, storeId }, include: INCLUDE });
      if (!found) throw new DomainError("NOT_FOUND");
      const current = toExpense(found);

      await assertDaysOpen(
        tx,
        storeId,
        current.businessDate,
        input.businessDate ?? current.businessDate,
      );
      const categories = await categoryListsFor(tx, storeId, input.categoryId);
      const next = unwrap(applyExpenseUpdate(current, input, categories, new Date()));
      const row = await tx.expense.update({
        where: { id },
        // 보낸 필드만 써요
        data: {
          ...(input.businessDate !== undefined && {
            businessDate: businessDateToDate(next.businessDate),
          }),
          ...(input.categoryId !== undefined && { categoryId: next.categoryId }),
          ...(input.amount !== undefined && { amount: numberToBigint(next.amount) }),
          ...(input.memo !== undefined && { memo: next.memo }),
        },
        include: INCLUDE,
      });
      const expense = toExpense(row);
      await tx.activity.create({
        data: {
          storeId,
          type: "expense_updated",
          summary: expenseSummary(expense, "수정했어요"),
          refId: expense.id,
        },
      });
      return expense;
    });
  }

  async remove(storeId: string, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await lockStore(tx, storeId);
      const found = await tx.expense.findFirst({ where: { id, storeId }, include: INCLUDE });
      if (!found) throw new DomainError("NOT_FOUND");
      const current = toExpense(found);

      await assertDaysOpen(tx, storeId, current.businessDate);
      await tx.expense.delete({ where: { id } });
      await tx.activity.create({
        data: {
          storeId,
          type: "expense_deleted",
          summary: expenseSummary(current, "삭제했어요"),
          refId: id,
        },
      });
    });
  }
}
