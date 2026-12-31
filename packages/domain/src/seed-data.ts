import type {
  Activity,
  Closing,
  Expense,
  ExpenseCategory,
  FixedCost,
  InventoryItem,
  SalesEntry,
  StockAdjustment,
  Store,
} from "@chagok/contracts";

/**
 * 저장소와 무관한 매장 데이터 묶음. 타입은 contracts의 응답 타입 그대로예요 (단일 매장이라 `storeId`는 두지 않아요).
 * 목업 서버는 이걸 메모리 DB로 쓰고, api는 개발 시드를 넣을 때 이 모양으로 받아요.
 */
export type SeedData = {
  store: Store;
  expenseCategories: ExpenseCategory[];
  /** 월 고정비 (보관 제외, 등록한 순서) */
  fixedCosts: FixedCost[];
  salesEntries: SalesEntry[];
  expenses: Expense[];
  inventoryItems: InventoryItem[];
  stockAdjustments: StockAdjustment[];
  /** 저장된 마감만 (`closed`·`reopened`). 기록이 없는 날은 `open`이에요 */
  closings: Closing[];
  activities: Activity[];
  /** 보관(삭제)된 카테고리·품목·고정비. 응답에는 싣지 않고, 이름 중복·"삭제한 카테고리" 판정과 id 번호 매기기에만 써요 */
  archived: {
    expenseCategories: ExpenseCategory[];
    inventoryItems: InventoryItem[];
    fixedCosts: FixedCost[];
  };
};
