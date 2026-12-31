import type { CreateFixedCostInput, FixedCost, UpdateFixedCostInput } from "@chagok/contracts";

import type { MockDb } from "../db";
import { nextId } from "./common";
import { fail, ok, type OpResult } from "./result";

/** `GET /fixed-costs` — 보관 제외, 등록한 순서 */
export function listFixedCosts(db: MockDb): FixedCost[] {
  return [...db.fixedCosts];
}

/** `POST /fixed-costs` — 이름은 겹쳐도 돼요 */
export function createFixedCost(db: MockDb, input: CreateFixedCostInput): OpResult<FixedCost> {
  const cost: FixedCost = {
    id: nextId("fc", [
      ...db.fixedCosts.map((c) => c.id),
      ...db.archived.fixedCosts.map((c) => c.id),
    ]),
    name: input.name.trim(),
    amount: input.amount,
  };
  db.fixedCosts.push(cost);
  return ok(cost);
}

/** `PATCH /fixed-costs/:id` — 보낸 필드만 바꿔요. 없거나 보관된 id는 `NOT_FOUND` */
export function updateFixedCost(
  db: MockDb,
  id: string,
  input: UpdateFixedCostInput,
): OpResult<FixedCost> {
  const index = db.fixedCosts.findIndex((cost) => cost.id === id);
  const current = db.fixedCosts[index];
  if (!current) return fail("NOT_FOUND");
  const updated: FixedCost = {
    ...current,
    ...(input.name === undefined ? {} : { name: input.name.trim() }),
    ...(input.amount === undefined ? {} : { amount: input.amount }),
  };
  db.fixedCosts[index] = updated;
  return ok(updated);
}

/** `DELETE /fixed-costs/:id` — 삭제 = 보관 */
export function archiveFixedCost(db: MockDb, id: string): OpResult<null> {
  const index = db.fixedCosts.findIndex((cost) => cost.id === id);
  const current = db.fixedCosts[index];
  if (!current) return fail("NOT_FOUND");
  db.fixedCosts.splice(index, 1);
  db.archived.fixedCosts.push(current);
  return ok(null);
}
