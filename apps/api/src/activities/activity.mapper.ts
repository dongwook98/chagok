import { type Activity, ActivitySchema, type ActivityType } from "@chagok/contracts";

import type { ActivityType as DbActivityType } from "../generated/prisma/client";

/** Prisma enum 키(`sale_created`) → API 값(`sale.created`). DB에는 `@map`으로 점 표기가 저장돼 있어요 */
const ACTIVITY_TYPE: Record<DbActivityType, ActivityType> = {
  sale_created: "sale.created",
  sale_updated: "sale.updated",
  sale_deleted: "sale.deleted",
  expense_created: "expense.created",
  expense_updated: "expense.updated",
  expense_deleted: "expense.deleted",
  stock_adjusted: "stock.adjusted",
  item_created: "item.created",
  day_closed: "day.closed",
  day_reopened: "day.reopened",
};

export type ActivityRow = {
  id: string;
  type: DbActivityType;
  summary: string;
  refId: string | null;
  createdAt: Date;
};

export const ACTIVITY_SELECT = {
  id: true,
  type: true,
  summary: true,
  refId: true,
  createdAt: true,
} as const;

/** 최신순 정렬 (같은 시각이면 id가 큰 것이 먼저). `[storeId, createdAt desc, id desc]` 인덱스와 같아요 */
export const ACTIVITY_ORDER = [{ createdAt: "desc" }, { id: "desc" }] as const;

export function toActivity(row: ActivityRow): Activity {
  return ActivitySchema.parse({
    id: row.id,
    type: ACTIVITY_TYPE[row.type],
    summary: row.summary,
    refId: row.refId,
    createdAt: row.createdAt.toISOString(),
  });
}
