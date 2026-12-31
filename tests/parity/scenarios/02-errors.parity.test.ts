// 오류 동등성: 검증 오류·401·없는 id 같은 "데이터를 바꾸지 않는" 오류 요청 (상태·오류 코드·details 경로·문구까지 같아야 해요).
// 마감·재고 부족처럼 상태가 필요한 오류는 writes.parity.test.ts의 흐름 안에 있어요.
import { describe, it } from "vitest";

import { ALLOWED_DIFFERENCES } from "../src/allowlist";
import { DEMO_LOGIN, EMPTY_DAY, TODAY, useParity } from "./support";

const parity = useParity();

describe("인증 오류", () => {
  it("POST /auth/login — 비밀번호 틀림 (UNAUTHORIZED)", async () => {
    await parity.call({
      method: "POST",
      path: "/auth/login",
      body: { email: DEMO_LOGIN.email, password: "wrong-password" },
      auth: false,
    });
  });

  it.each([
    ["이메일 형식", { email: "not-email", password: "chagok1234" }],
    ["비밀번호 없음", { email: DEMO_LOGIN.email, password: "" }],
    ["빈 객체", {}],
  ])("POST /auth/login — 검증 오류: %s", async (_label, body) => {
    await parity.call({ method: "POST", path: "/auth/login", body, auth: false });
  });

  it("POST /auth/login — 깨진 JSON", async () => {
    await parity.call({ method: "POST", path: "/auth/login", rawBody: "{oops", auth: false });
  });

  it("POST /auth/signup — 검증 오류", async () => {
    await parity.call({
      method: "POST",
      path: "/auth/signup",
      body: { email: "x", password: "1", storeName: "", businessType: "nope" },
      auth: false,
    });
  });

  it("GET /auth/me — 쿠키 없음 (UNAUTHORIZED)", async () => {
    await parity.call({ method: "GET", path: "/auth/me", auth: false });
  });
});

describe("쿠키 없음 (401)", () => {
  it.each([
    ["/store"],
    ["/dashboard"],
    ["/expense-categories"],
    ["/fixed-costs"],
    ["/inventory-items"],
    ["/activities"],
    [`/closings/${TODAY}`],
  ])("GET %s", async (path) => {
    await parity.call({
      method: "GET",
      path,
      auth: false,
      allow: ALLOWED_DIFFERENCES.noSessionRead,
    });
  });

  it.each([
    ["POST", "/sales"],
    ["POST", "/expenses"],
    ["POST", "/expense-categories"],
    ["POST", "/fixed-costs"],
    ["POST", "/inventory-items"],
    ["PATCH", "/store"],
  ])("%s %s (잘못된 본문)", async (method, path) => {
    await parity.call({
      method: method as "POST" | "PATCH",
      path,
      body: {},
      auth: false,
      allow: ALLOWED_DIFFERENCES.noSessionWrite,
    });
  });
});

describe("조회 검증 오류", () => {
  it.each([
    ["from·to 없음", "/sales"],
    ["from만", `/sales?from=${TODAY}`],
    ["날짜 형식", "/sales?from=2026-1-1&to=2026-12-31"],
    ["없는 날짜", "/sales?from=2026-02-31&to=2026-03-01"],
    ["from > to", `/sales?from=${TODAY}&to=${EMPTY_DAY}`],
    ["93일", "/sales?from=2026-01-01&to=2026-04-03"],
    ["summary 날짜 형식", "/sales/summary?date=today"],
    ["지출 기간 없음", "/expenses"],
    ["지출 from > to", `/expenses?from=${TODAY}&to=${EMPTY_DAY}`],
    ["대시보드 range", "/dashboard?range=14"],
    ["대시보드 range 문자", "/dashboard?range=week"],
    ["대시보드 날짜", "/dashboard?date=12/20"],
    ["재고 lowStock", "/inventory-items?lowStock=maybe"],
    ["활동 limit 0", "/activities?limit=0"],
    ["활동 limit 51", "/activities?limit=51"],
    ["활동 limit 문자", "/activities?limit=many"],
    ["활동 limit 소수", "/activities?limit=2.5"],
    ["마감 날짜 형식", "/closings/20261220"],
    ["마감 없는 날짜", "/closings/2026-02-30"],
  ])("GET — %s", async (_label, path) => {
    await parity.call({ method: "GET", path });
  });

  it("GET /activities?cursor — 깨진 커서", async () => {
    await parity.call({ method: "GET", path: "/activities?cursor=not-a-real-cursor" });
  });
});

describe("없는 id (NOT_FOUND)", () => {
  const missing = "no-such-id";

  it("PATCH /sales/:id", async () => {
    await parity.call({ method: "PATCH", path: `/sales/${missing}`, body: { card: 1000 } });
  });

  it("DELETE /sales/:id", async () => {
    await parity.call({ method: "DELETE", path: `/sales/${missing}` });
  });

  it("PATCH /expenses/:id", async () => {
    await parity.call({ method: "PATCH", path: `/expenses/${missing}`, body: { amount: 1000 } });
  });

  it("DELETE /expenses/:id", async () => {
    await parity.call({ method: "DELETE", path: `/expenses/${missing}` });
  });

  it("PATCH /expense-categories/:id", async () => {
    await parity.call({
      method: "PATCH",
      path: `/expense-categories/${missing}`,
      body: { name: "새 이름" },
    });
  });

  it("DELETE /expense-categories/:id", async () => {
    await parity.call({ method: "DELETE", path: `/expense-categories/${missing}` });
  });

  it("PATCH /fixed-costs/:id", async () => {
    await parity.call({ method: "PATCH", path: `/fixed-costs/${missing}`, body: { amount: 1000 } });
  });

  it("DELETE /fixed-costs/:id", async () => {
    await parity.call({ method: "DELETE", path: `/fixed-costs/${missing}` });
  });

  it("PATCH /inventory-items/:id", async () => {
    await parity.call({
      method: "PATCH",
      path: `/inventory-items/${missing}`,
      body: { name: "x" },
    });
  });

  it("DELETE /inventory-items/:id", async () => {
    await parity.call({ method: "DELETE", path: `/inventory-items/${missing}` });
  });

  it("POST /inventory-items/:id/adjustments", async () => {
    await parity.call({
      method: "POST",
      path: `/inventory-items/${missing}/adjustments`,
      body: { delta: 1 },
    });
  });

  it("POST /expenses — 없는 카테고리", async () => {
    await parity.call({
      method: "POST",
      path: "/expenses",
      body: { businessDate: TODAY, categoryId: missing, amount: 1000 },
    });
  });
});

describe("쓰기 검증 오류 (본문)", () => {
  it.each([
    ["빈 본문", {}],
    ["금액 모두 0", { businessDate: TODAY, card: 0, cash: 0, transfer: 0, delivery: 0 }],
    ["음수 금액", { businessDate: TODAY, card: -1, cash: 0, transfer: 0, delivery: 0 }],
    ["소수 금액", { businessDate: TODAY, card: 10.5, cash: 0, transfer: 0, delivery: 0 }],
    ["금액 상한", { businessDate: TODAY, card: 10_000_000_000, cash: 0, transfer: 0, delivery: 0 }],
    ["날짜 형식", { businessDate: "12/20", card: 1000, cash: 0, transfer: 0, delivery: 0 }],
    [
      "메모 201자",
      {
        businessDate: TODAY,
        card: 1000,
        cash: 0,
        transfer: 0,
        delivery: 0,
        memo: "가".repeat(201),
      },
    ],
    ["문자열 금액", { businessDate: TODAY, card: "1000", cash: 0, transfer: 0, delivery: 0 }],
  ])("POST /sales — %s", async (_label, body) => {
    await parity.call({ method: "POST", path: "/sales", body });
  });

  it.each([
    ["본문 없음", undefined],
    ["배열", "[]"],
  ])("POST /sales — 객체가 아닌 본문: %s", async (_label, rawBody) => {
    await parity.call({ method: "POST", path: "/sales", rawBody });
  });

  it.each([
    ["빈 문자열", ""],
    ["null", "null"],
    ["숫자", "123"],
  ])("POST /sales — 객체가 아닌 JSON 본문(허용된 차이): %s", async (_label, rawBody) => {
    await parity.call({
      method: "POST",
      path: "/sales",
      rawBody,
      allow: ALLOWED_DIFFERENCES.bodyNotObject,
    });
  });

  it("POST /sales — 깨진 JSON", async () => {
    await parity.call({ method: "POST", path: "/sales", rawBody: "{oops" });
  });

  it("PATCH /sales/:id — 바꿀 필드 없음 (없는 id여도 검증이 먼저)", async () => {
    await parity.call({ method: "PATCH", path: "/sales/no-such-id", body: {} });
  });

  it("PATCH /sales/:id — 네 금액이 모두 0", async () => {
    await parity.call({
      method: "PATCH",
      path: "/sales/no-such-id",
      body: { card: 0, cash: 0, transfer: 0, delivery: 0 },
    });
  });

  it.each([
    ["빈 본문", {}],
    ["카테고리 없음", { businessDate: TODAY, amount: 1000 }],
    ["금액 0", { businessDate: TODAY, categoryId: "c", amount: 0 }],
    ["소수 금액", { businessDate: TODAY, categoryId: "c", amount: 1.5 }],
  ])("POST /expenses — %s", async (_label, body) => {
    await parity.call({ method: "POST", path: "/expenses", body });
  });

  it("PATCH /expenses/:id — 바꿀 필드 없음", async () => {
    await parity.call({ method: "PATCH", path: "/expenses/no-such-id", body: {} });
  });

  it.each([
    ["빈 이름", { name: "" }],
    ["공백 이름", { name: "   " }],
    ["21자", { name: "가".repeat(21) }],
    ["이름 없음", {}],
  ])("POST /expense-categories — %s", async (_label, body) => {
    await parity.call({ method: "POST", path: "/expense-categories", body });
  });

  it.each([
    ["바꿀 필드 없음", {}],
    ["순서 음수", { sortOrder: -1 }],
    ["순서 상한", { sortOrder: 1_000_001 }],
    ["공제 대상이 불리언이 아님", { vatDeductible: "yes" }],
  ])("PATCH /expense-categories/:id — %s", async (_label, body) => {
    await parity.call({ method: "PATCH", path: "/expense-categories/no-such-id", body });
  });

  it.each([
    ["빈 본문", {}],
    ["빈 이름", { name: "", amount: 1000 }],
    ["공백 이름", { name: "   ", amount: 1000 }],
    ["21자", { name: "가".repeat(21), amount: 1000 }],
    ["금액 없음", { name: "인터넷" }],
    ["금액 0", { name: "인터넷", amount: 0 }],
    ["금액 음수", { name: "인터넷", amount: -1 }],
    ["금액 소수", { name: "인터넷", amount: 1.5 }],
    ["금액 문자열", { name: "인터넷", amount: "1000" }],
    ["금액 상한 초과", { name: "인터넷", amount: 10_000_000_000 }],
  ])("POST /fixed-costs — %s", async (_label, body) => {
    await parity.call({ method: "POST", path: "/fixed-costs", body });
  });

  it.each([
    ["바꿀 필드 없음", {}],
    ["빈 이름", { name: " " }],
    ["금액 0", { amount: 0 }],
    ["금액 상한 초과", { amount: 10_000_000_000 }],
  ])("PATCH /fixed-costs/:id — %s", async (_label, body) => {
    await parity.call({ method: "PATCH", path: "/fixed-costs/no-such-id", body });
  });

  it.each([
    ["빈 본문", {}],
    ["단위 없음", { name: "우유", quantity: 1, minQuantity: 1 }],
    ["단위 잘못", { name: "우유", unit: "box", quantity: 1, minQuantity: 1 }],
    ["수량 음수", { name: "우유", unit: "L", quantity: -1, minQuantity: 1 }],
    ["소수 셋째 자리", { name: "우유", unit: "L", quantity: 1.234, minQuantity: 1 }],
    ["이름 31자", { name: "가".repeat(31), unit: "L", quantity: 1, minQuantity: 1 }],
  ])("POST /inventory-items — %s", async (_label, body) => {
    await parity.call({ method: "POST", path: "/inventory-items", body });
  });

  it.each([
    ["바꿀 필드 없음", {}],
    ["수량은 조정으로만 (quantity)", { quantity: 3 }],
    ["단위 잘못", { unit: "box" }],
  ])("PATCH /inventory-items/:id — %s", async (_label, body) => {
    await parity.call({ method: "PATCH", path: "/inventory-items/no-such-id", body });
  });

  it.each([
    ["0", { delta: 0 }],
    ["없음", {}],
    ["문자열", { delta: "1" }],
    ["소수 셋째 자리", { delta: 0.001 }],
  ])("POST /inventory-items/:id/adjustments — %s", async (_label, body) => {
    await parity.call({ method: "POST", path: "/inventory-items/no-such-id/adjustments", body });
  });

  it.each([
    ["빈 본문", {}],
    ["cashCounted 없음", { startingCash: 50_000, cashCounted: null }],
    ["cashCounted 음수", { startingCash: 50_000, cashCounted: -1 }],
    ["startingCash 음수", { startingCash: -1, cashCounted: 1000 }],
    ["startingCash 소수", { startingCash: 1.5, cashCounted: 1000 }],
  ])("POST /closings/:date — %s", async (_label, body) => {
    await parity.call({ method: "POST", path: `/closings/${EMPTY_DAY}`, body });
  });

  it.each([
    ["바꿀 필드 없음", {}],
    ["이름 비움", { name: "" }],
    ["이름 31자", { name: "가".repeat(31) }],
    ["업종 잘못", { businessType: "bank" }],
    ["과세 유형 잘못", { taxType: "bank" }],
    ["과세 유형 null", { taxType: null }],
    ["시작 시재 음수", { defaultStartingCash: -1 }],
  ])("PATCH /store — %s", async (_label, body) => {
    await parity.call({ method: "PATCH", path: "/store", body });
  });
});
