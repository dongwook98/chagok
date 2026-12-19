import { Injectable } from "@nestjs/common";

import {
  type CreateInventoryItemInput,
  type CreateStockAdjustmentInput,
  type InventoryItem,
  InventoryItemSchema,
  type UpdateInventoryItemInput,
} from "@chagok/contracts";
import {
  applyItemUpdate,
  applyStockAdjustment,
  fromCenti,
  isLowQuantity,
  itemCreatedSummary,
  newInventoryItem,
  stockAdjustedSummary,
  toCenti,
} from "@chagok/domain";

import type { InventoryUnit } from "../generated/prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { DomainError, unwrap } from "../shared/domain-error";
import { decimalToNumber } from "../shared/serialize";

type ItemRow = {
  id: string;
  name: string;
  unit: InventoryUnit;
  quantity: { toNumber(): number };
  minQuantity: { toNumber(): number };
  updatedAt: Date;
};

const SELECT = {
  id: true,
  name: true,
  unit: true,
  quantity: true,
  minQuantity: true,
  updatedAt: true,
} as const;

/** DB 행 → `InventoryItem`. `isLow`는 저장하지 않고 매번 계산해요 */
function toItem(row: ItemRow): InventoryItem {
  const quantity = decimalToNumber(row.quantity);
  const minQuantity = decimalToNumber(row.minQuantity);
  return InventoryItemSchema.parse({
    id: row.id,
    name: row.name,
    unit: row.unit,
    quantity,
    minQuantity,
    isLow: isLowQuantity(quantity, minQuantity),
    updatedAt: row.updatedAt.toISOString(),
  });
}

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  /** 보관 제외, 추가한 순서(목업과 같아요). `lowStock`이 `true`면 부족한 품목만 */
  async list(storeId: string, lowStock?: boolean): Promise<InventoryItem[]> {
    const rows = await this.prisma.inventoryItem.findMany({
      where: { storeId, archivedAt: null },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: SELECT,
    });
    const items = rows.map(toItem);
    return lowStock ? items.filter((item) => item.isLow) : items;
  }

  async create(storeId: string, input: CreateInventoryItemInput): Promise<InventoryItem> {
    // id는 DB(cuid)가 정해요. 규칙 함수는 정규화(이름 trim 등)에만 쓰고 id는 저장 뒤 채워요
    const draft = newInventoryItem(input, "", new Date());
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.inventoryItem.create({
        data: {
          storeId,
          name: draft.name,
          unit: draft.unit,
          quantity: fromCenti(toCenti(draft.quantity)),
          minQuantity: fromCenti(toCenti(draft.minQuantity)),
        },
        select: SELECT,
      });
      const item = toItem(row);
      await tx.activity.create({
        data: {
          storeId,
          type: "item_created",
          summary: itemCreatedSummary(item),
          refId: item.id,
        },
      });
      return item;
    });
  }

  /** 이름·단위·최소 수량만. 수량은 조정으로만 바뀌어요 */
  async update(
    storeId: string,
    id: string,
    input: UpdateInventoryItemInput,
  ): Promise<InventoryItem> {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.inventoryItem.findFirst({
        where: { id, storeId, archivedAt: null },
        select: SELECT,
      });
      if (!current) throw new DomainError("NOT_FOUND");

      const next = applyItemUpdate(toItem(current), input, new Date());
      // 보낸 필드만 써요. 안 보낸 필드(특히 수량)까지 쓰면 동시 조정을 되돌려요
      const { count } = await tx.inventoryItem.updateMany({
        where: { id, storeId, archivedAt: null },
        data: {
          ...(input.name !== undefined && { name: next.name }),
          ...(input.unit !== undefined && { unit: next.unit }),
          ...(input.minQuantity !== undefined && { minQuantity: next.minQuantity }),
        },
      });
      if (count === 0) throw new DomainError("NOT_FOUND");
      // updateMany는 @updatedAt을 채워 주지만 행을 돌려주지 않아서 다시 읽어요
      const row = await tx.inventoryItem.findUniqueOrThrow({ where: { id }, select: SELECT });
      return toItem(row);
    });
  }

  /** 삭제 = 보관 (조정 기록은 그대로) */
  async archive(storeId: string, id: string): Promise<void> {
    const { count } = await this.prisma.inventoryItem.updateMany({
      where: { id, storeId, archivedAt: null },
      data: { archivedAt: new Date() },
    });
    if (count === 0) throw new DomainError("NOT_FOUND");
  }

  /**
   * 재고 조정. 품목 행을 `FOR UPDATE`로 잠근 뒤 읽고 쓰기 때문에, 같은 품목에 동시에 조정이 와도
   * 하나씩 차례로 처리돼서 수량이 0 미만이 되거나 조정이 사라지지 않아요.
   */
  async adjust(
    storeId: string,
    id: string,
    input: CreateStockAdjustmentInput,
  ): Promise<InventoryItem> {
    // 0.01 단위로 맞춰서 저장해요. 기록의 delta와 quantityAfter가 같은 반올림을 거쳐야 장부가 맞아요
    const delta = fromCenti(toCenti(input.delta));
    return this.prisma.$transaction(
      async (tx) => {
        const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "InventoryItem"
        WHERE "id" = ${id} AND "storeId" = ${storeId} AND "archivedAt" IS NULL
        FOR UPDATE`;
        if (locked.length === 0) throw new DomainError("NOT_FOUND");

        // 잠근 뒤에 읽어요 (먼저 읽으면 기다리는 사이 바뀐 수량을 놓쳐요)
        const current = await tx.inventoryItem.findUniqueOrThrow({ where: { id }, select: SELECT });
        const { quantityAfter } = unwrap(applyStockAdjustment(toItem(current), delta, new Date()));

        const row = await tx.inventoryItem.update({
          where: { id },
          data: { quantity: quantityAfter },
          select: SELECT,
        });
        await tx.stockAdjustment.create({ data: { itemId: id, delta, quantityAfter } });
        const item = toItem(row);
        await tx.activity.create({
          data: {
            storeId,
            type: "stock_adjusted",
            summary: stockAdjustedSummary(item, delta),
            refId: id,
          },
        });
        return item;
      },
      // 같은 품목에 조정이 몰리면 잠금 대기가 기본 한도(2s/5s)를 넘겨 500이 날 수 있어서 넉넉히 둬요
      { maxWait: 10_000, timeout: 10_000 },
    );
  }
}
