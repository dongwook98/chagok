import type { Store, UpdateStoreInput } from "@chagok/contracts";
import { applyStoreUpdate } from "@chagok/domain";

import type { MockDb } from "../db";
import { ok, type OpResult } from "./result";

/** `GET /store` */
export function getStore(db: MockDb): Store {
  return db.store;
}

/** `PATCH /store` — 보낸 필드만 바꿔요 (이름은 앞뒤 공백을 지워요) */
export function updateStore(db: MockDb, input: UpdateStoreInput): OpResult<Store> {
  db.store = applyStoreUpdate(db.store, input);
  return ok(db.store);
}
