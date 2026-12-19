import type {
  CreateSalesEntryInput,
  IsoDate,
  SalesEntry,
  SalesListParams,
  SalesSummary,
  UpdateSalesEntryInput,
} from "@chagok/contracts";
import {
  applySalesUpdate,
  byNewest,
  inRange,
  newSalesEntry,
  saleSummary,
  sumByMethod,
  sumSales,
} from "@chagok/domain";

import type { MockDb } from "../db";
import { appendActivity, checkOpen, nextId } from "./common";
import { fail, ok, type OpResult } from "./result";

/** `GET /sales?from&to` — 최신순 */
export function listSales(db: MockDb, { from, to }: SalesListParams): SalesEntry[] {
  return inRange(db.salesEntries, from, to).sort(byNewest);
}

/** `GET /sales/summary?date=` — 하루 합계·결제수단별 합계 (서버 계산값) */
export function summarizeSales(db: MockDb, date: IsoDate): SalesSummary {
  const entries = db.salesEntries.filter((entry) => entry.businessDate === date);
  return { date, total: sumSales(entries), salesByMethod: sumByMethod(entries) };
}

/** `POST /sales` — 마감한 날이면 `DAY_CLOSED` */
export function createSale(
  db: MockDb,
  input: CreateSalesEntryInput,
  now: Date,
): OpResult<SalesEntry> {
  const open = checkOpen(db, input.businessDate);
  if (!open.ok) return open;
  const created = newSalesEntry(
    input,
    nextId(
      "sl",
      db.salesEntries.map((e) => e.id),
    ),
    now,
  );
  if (!created.ok) return created;
  const entry = created.value;
  db.salesEntries.push(entry);
  appendActivity(
    db,
    { type: "sale.created", summary: saleSummary(entry, "입력했어요"), refId: entry.id },
    now,
  );
  return ok(entry);
}

/** `PATCH /sales/:id` — 원래 날짜와 옮겨 갈 날짜가 모두 열려 있어야 해요 */
export function updateSale(
  db: MockDb,
  id: string,
  input: UpdateSalesEntryInput,
  now: Date,
): OpResult<SalesEntry> {
  const index = db.salesEntries.findIndex((entry) => entry.id === id);
  const current = db.salesEntries[index];
  if (!current) return fail("NOT_FOUND");

  const businessDate = input.businessDate ?? current.businessDate;
  const open = checkOpen(db, current.businessDate, businessDate);
  if (!open.ok) return open;

  const result = applySalesUpdate(current, input, now);
  if (!result.ok) return result;
  const updated = result.value;
  db.salesEntries[index] = updated;
  appendActivity(
    db,
    { type: "sale.updated", summary: saleSummary(updated, "수정했어요"), refId: id },
    now,
  );
  return ok(updated);
}

/** `DELETE /sales/:id` */
export function deleteSale(db: MockDb, id: string, now: Date): OpResult<null> {
  const index = db.salesEntries.findIndex((entry) => entry.id === id);
  const current = db.salesEntries[index];
  if (!current) return fail("NOT_FOUND");
  const open = checkOpen(db, current.businessDate);
  if (!open.ok) return open;

  db.salesEntries.splice(index, 1);
  appendActivity(
    db,
    { type: "sale.deleted", summary: saleSummary(current, "삭제했어요"), refId: id },
    now,
  );
  return ok(null);
}
