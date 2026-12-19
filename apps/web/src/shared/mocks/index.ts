/** 테스트 데이터 빌더·집계·시드는 @chagok/domain에 있고, 기존 import 경로를 유지하려고 다시 내보내요 */
export { getDb, getScenario, type MockDb, resetMockDb, setMockScenario } from "./db";
export { handlers } from "./handlers";
export { createMockServer } from "./http-server";
export { buildDashboard, createEmptyDb, createSeedDb } from "@chagok/domain";
export {
  buildActivity,
  buildClosing,
  buildExpense,
  buildInventoryItem,
  buildSale,
} from "@chagok/domain/testing";
