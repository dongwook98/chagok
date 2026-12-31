import { beforeEach, describe, expect, it } from "vitest";

import { createSeedDb } from "@chagok/domain";

import type { MockDb } from "../db";
import { getStore, updateStore } from "./store";

let db: MockDb;
beforeEach(() => {
  db = createSeedDb(new Date("2026-12-18T05:00:00Z"));
});

describe("매장", () => {
  it("조회는 시드 매장을 돌려줘요", () => {
    expect(getStore(db)).toMatchObject({ id: db.store.id, name: db.store.name });
  });

  it("보낸 필드만 바꾸고 이름은 앞뒤 공백을 지워요", () => {
    const before = getStore(db);
    const result = updateStore(db, { name: "  새 매장 ", defaultStartingCash: 70000 });
    expect(result).toMatchObject({
      ok: true,
      value: {
        id: before.id,
        name: "새 매장",
        businessType: before.businessType,
        defaultStartingCash: 70000,
      },
    });
    expect(getStore(db).name).toBe("새 매장");
  });

  it("과세 유형만 보내면 그것만 바뀌어요 (시드 매장은 일반, 새 매장은 모름)", () => {
    const before = getStore(db);
    expect(before.taxType).toBe("general");
    updateStore(db, { taxType: "exempt" });
    expect(getStore(db)).toEqual({ ...before, taxType: "exempt" });
  });

  it("업종만 바꿔도 나머지는 그대로예요", () => {
    const before = getStore(db);
    updateStore(db, { businessType: "bakery" });
    expect(getStore(db)).toEqual({ ...before, businessType: "bakery" });
  });
});
