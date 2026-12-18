import type {
  Activity,
  Closing,
  Expense,
  ExpenseCategory,
  InventoryItem,
  MockScenario,
  SalesEntry,
  StockAdjustment,
  Store,
} from "@chagok/contracts";

import { createEmptyDb, createSeedDb } from "./seed";

/** 메모리 목업 DB. 타입은 contracts의 응답 타입 그대로예요 (단일 매장이라 `storeId`는 두지 않아요) */
export type MockDb = {
  store: Store;
  expenseCategories: ExpenseCategory[];
  salesEntries: SalesEntry[];
  expenses: Expense[];
  inventoryItems: InventoryItem[];
  stockAdjustments: StockAdjustment[];
  /** 저장된 마감만 (`closed`·`reopened`). 기록이 없는 날은 `open`이에요 */
  closings: Closing[];
  activities: Activity[];
  /** 보관(삭제)된 카테고리·품목. 응답에는 싣지 않고, 이름 중복·"삭제한 카테고리" 판정에만 써요 */
  archived: { expenseCategories: ExpenseCategory[]; inventoryItems: InventoryItem[] };
};

type MockState = { scenario: MockScenario; db: MockDb };

let state: MockState | undefined;

function ensureState(): MockState {
  state ??= { scenario: "default", db: createSeedDb(new Date()) };
  return state;
}

/** 현재 목업 DB. 처음 부르는 순간(서버 시작 직후) 그때의 KST 오늘 기준으로 시드해요 */
export function getDb(): MockDb {
  return ensureState().db;
}

export function getScenario(): MockScenario {
  return ensureState().scenario;
}

/** 시드 데이터로 되돌리고 시나리오도 `default`로 해요 */
export function resetMockDb(now: Date = new Date()): void {
  state = { scenario: "default", db: createSeedDb(now) };
}

/**
 * 개발용 시나리오 전환.
 * default = 시드 데이터, empty = 방금 가입한 새 매장, error = 데이터는 그대로 두고 모든 API가 `INTERNAL`
 */
export function setMockScenario(scenario: MockScenario, now: Date = new Date()): void {
  if (scenario === "default") state = { scenario, db: createSeedDb(now) };
  else if (scenario === "empty") state = { scenario, db: createEmptyDb() };
  else state = { scenario, db: ensureState().db };
}
