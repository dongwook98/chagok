// 경계 사례: 상한·하한, 공백·대소문자, 미래 날짜, 수량 오버플로처럼 구현이 갈리기 쉬운 곳.
// 03-writes 뒤에 돌아요 (이 시점에 오늘·내일은 마감한 상태, 활성 카테고리는 하나만 남아 있어요).
import { describe, it } from "vitest";

import { ALLOWED_DIFFERENCES } from "../src/allowlist";
import { day, useParity } from "./support";

const parity = useParity();

// 시드의 지난 날은 거의 마감돼 있고 03-writes가 남은 날도 마감해서, 마감 기록이 없는 날(시드 30일보다 이전·내일모레)을 써요
const OPEN_DAY = day(-45);
const FUTURE_DAY = day(2);

describe("준비", () => {
  it("GET /expense-categories", async () => {
    await parity.call({
      method: "GET",
      path: "/expense-categories",
      capture: { cat1: "items.0.id" },
    });
  });
});

describe("매출·지출 경계", () => {
  it("메모: 200자·201자·공백만·앞뒤 공백·이모지", async () => {
    const base = { businessDate: OPEN_DAY, card: 1_000, cash: 0, transfer: 0, delivery: 0 };
    await parity.call({
      method: "POST",
      path: "/sales",
      body: { ...base, memo: "가".repeat(200) },
      capture: { s1: "id" },
    });
    await parity.call({
      method: "POST",
      path: "/sales",
      body: { ...base, memo: "가".repeat(201) },
    });
    await parity.call({ method: "POST", path: "/sales", body: { ...base, memo: "   " } });
    await parity.call({ method: "POST", path: "/sales", body: { ...base, memo: "  앞뒤 공백  " } });
    await parity.call({ method: "POST", path: "/sales", body: { ...base, memo: "☕ 라떼 🥐" } });
    await parity.call({ method: "PATCH", path: "/sales/{s1}", body: { memo: "   " } });
    await parity.call({ method: "GET", path: `/sales?from=${OPEN_DAY}&to=${OPEN_DAY}` });
  });

  it("금액 상한: 9,999,999,999원 (네 결제수단 합계는 int4를 넘어요)", async () => {
    await parity.call({
      method: "POST",
      path: "/sales",
      body: {
        businessDate: day(-46),
        card: 9_999_999_999,
        cash: 9_999_999_999,
        transfer: 9_999_999_999,
        delivery: 9_999_999_999,
      },
    });
    await parity.call({
      method: "POST",
      path: "/expenses",
      body: { businessDate: day(-46), categoryId: "{cat1}", amount: 9_999_999_999 },
    });
    await parity.call({ method: "GET", path: `/sales/summary?date=${day(-46)}` });
    await parity.call({ method: "GET", path: `/closings/${day(-46)}` });
    await parity.call({ method: "GET", path: `/dashboard?date=${day(-46)}&range=7` });
    await parity.call({
      method: "POST",
      path: `/closings/${day(-46)}`,
      body: { startingCash: 9_999_999_999, cashCounted: 0, memo: "상한" },
    });
    await parity.call({ method: "GET", path: `/closings/${day(-46)}` });
  });

  it("날짜: 미래·아주 옛날·기록 없는 먼 날", async () => {
    await parity.call({
      method: "POST",
      path: "/sales",
      body: { businessDate: FUTURE_DAY, card: 1_000, cash: 0, transfer: 0, delivery: 0 },
    });
    await parity.call({
      method: "POST",
      path: "/sales",
      body: { businessDate: "1999-12-31", card: 1_000, cash: 0, transfer: 0, delivery: 0 },
    });
    await parity.call({ method: "GET", path: `/sales?from=${FUTURE_DAY}&to=${FUTURE_DAY}` });
    await parity.call({ method: "GET", path: `/dashboard?date=${FUTURE_DAY}&range=7` });
    await parity.call({ method: "GET", path: `/closings/${FUTURE_DAY}` });
    await parity.call({ method: "GET", path: "/dashboard?date=1999-12-31&range=30" });
    await parity.call({ method: "GET", path: "/sales?from=1999-12-01&to=1999-12-31" });
  });

  it("본문에 모르는 필드는 무시해요", async () => {
    await parity.call({
      method: "POST",
      path: "/sales",
      body: {
        businessDate: OPEN_DAY,
        card: 500,
        cash: 0,
        transfer: 0,
        delivery: 0,
        foo: "bar",
        id: "x",
      },
      capture: { s2: "id" },
    });
    await parity.call({ method: "PATCH", path: "/sales/{s2}", body: { card: 600, total: 99 } });
    await parity.call({ method: "GET", path: `/sales?from=${OPEN_DAY}&to=${OPEN_DAY}` });
  });

  it("같은 날 여러 건의 정렬(최신순)", async () => {
    for (let i = 1; i <= 4; i += 1) {
      await parity.call({
        method: "POST",
        path: "/sales",
        body: { businessDate: day(-47), card: i * 100, cash: 0, transfer: 0, delivery: 0 },
      });
      await parity.call({
        method: "POST",
        path: "/expenses",
        body: { businessDate: day(-47), categoryId: "{cat1}", amount: i * 100 },
      });
    }
    await parity.call({ method: "GET", path: `/sales?from=${day(-48)}&to=${day(-47)}` });
    await parity.call({ method: "GET", path: `/expenses?from=${day(-48)}&to=${day(-47)}` });
  });

  it("쿼리 파라미터가 겹치거나 모르는 것이 섞여도", async () => {
    await parity.call({ method: "GET", path: `/sales?from=${day(-48)}&to=${day(-47)}&foo=1` });
    await parity.call({
      method: "GET",
      path: `/sales?from=${day(-49)}&from=${day(-48)}&to=${day(-47)}`,
      allow: ALLOWED_DIFFERENCES.repeatedQueryParam,
    });
    await parity.call({
      method: "GET",
      path: `/expenses?from=${day(-48)}&to=${day(-47)}&categoryId=`,
    });
  });
});

describe("카테고리 이름 경계", () => {
  it("20자·21자·대소문자·전각·내부 공백", async () => {
    await parity.call({
      method: "POST",
      path: "/expense-categories",
      body: { name: "가".repeat(20) },
    });
    await parity.call({
      method: "POST",
      path: "/expense-categories",
      body: { name: "가".repeat(21) },
    });
    await parity.call({ method: "POST", path: "/expense-categories", body: { name: "Cafe" } });
    await parity.call({ method: "POST", path: "/expense-categories", body: { name: "cafe" } });
    await parity.call({ method: "POST", path: "/expense-categories", body: { name: "CAFE" } });
    await parity.call({ method: "POST", path: "/expense-categories", body: { name: "Ｃafe" } });
    await parity.call({ method: "POST", path: "/expense-categories", body: { name: "배달  앱" } });
    await parity.call({ method: "POST", path: "/expense-categories", body: { name: "배달 앱" } });
    await parity.call({ method: "GET", path: "/expense-categories" });
  });
});

describe("재고 경계", () => {
  it("이름 30자·중복 이름·0 수량·소수", async () => {
    await parity.call({
      method: "POST",
      path: "/inventory-items",
      body: { name: "가".repeat(30), unit: "kg", quantity: 0, minQuantity: 0 },
    });
    await parity.call({
      method: "POST",
      path: "/inventory-items",
      body: { name: "우유", unit: "L", quantity: 0.07, minQuantity: 0.07 },
      capture: { milk: "id" },
    });
    await parity.call({
      method: "POST",
      path: "/inventory-items",
      body: { name: "우유", unit: "L", quantity: 1.15, minQuantity: 1.15 },
    });
    await parity.call({ method: "GET", path: "/inventory-items?lowStock=true" });
    await parity.call({ method: "GET", path: "/inventory-items" });
  });

  it("수량 상한 99,999,999.99: 넘게 늘리면?", async () => {
    await parity.call({
      method: "POST",
      path: "/inventory-items",
      body: { name: "대용량", unit: "ea", quantity: 99_999_999.99, minQuantity: 99_999_999.99 },
      capture: { big: "id" },
    });
    await parity.call({
      method: "POST",
      path: "/inventory-items",
      body: { name: "초과", unit: "ea", quantity: 100_000_000, minQuantity: 0 },
    });
    await parity.call({
      method: "POST",
      path: "/inventory-items/{big}/adjustments",
      body: { delta: 0.01 },
    });
    await parity.call({
      method: "POST",
      path: "/inventory-items/{big}/adjustments",
      body: { delta: 100_000_000 },
    });
    await parity.call({
      method: "POST",
      path: "/inventory-items/{big}/adjustments",
      body: { delta: -99_999_999.99 },
    });
    await parity.call({ method: "GET", path: "/inventory-items" });
    await parity.call({ method: "GET", path: "/dashboard" });
  });

  it("조정 하나가 0.01 단위로 쌓여도 오차가 없어요", async () => {
    for (let i = 0; i < 12; i += 1) {
      await parity.call({
        method: "POST",
        path: "/inventory-items/{milk}/adjustments",
        body: { delta: 0.01 },
      });
    }
    await parity.call({ method: "GET", path: "/inventory-items" });
  });
});

describe("매장·마감 경계", () => {
  it("매장 이름 30자·31자·공백", async () => {
    await parity.call({ method: "PATCH", path: "/store", body: { name: "가".repeat(30) } });
    await parity.call({ method: "PATCH", path: "/store", body: { name: "가".repeat(31) } });
    await parity.call({ method: "PATCH", path: "/store", body: { name: "   " } });
    await parity.call({
      method: "PATCH",
      path: "/store",
      body: { defaultStartingCash: 9_999_999_999 },
    });
    await parity.call({
      method: "PATCH",
      path: "/store",
      body: { defaultStartingCash: 10_000_000_000 },
    });
    await parity.call({ method: "GET", path: "/store" });
    await parity.call({ method: "GET", path: "/auth/me" });
  });

  it("마감 메모 200자·201자, 현금 실제가 예상보다 많은 경우", async () => {
    await parity.call({
      method: "POST",
      path: `/closings/${day(-47)}`,
      body: { startingCash: 1_000, cashCounted: 500_000, memo: "가".repeat(200) },
    });
    await parity.call({
      method: "POST",
      path: `/closings/${day(-48)}`,
      body: { startingCash: 1_000, cashCounted: 500_000, memo: "가".repeat(201) },
    });
    await parity.call({ method: "GET", path: `/closings/${day(-47)}` });
    await parity.call({ method: "GET", path: `/closings/${day(-48)}` });
  });
});

describe("활동 기록 마무리", () => {
  it("활동 전체 (모든 종류의 문구)", async () => {
    let reply = await parity.call({
      method: "GET",
      path: "/activities?limit=50",
      capture: { cursor: "nextCursor" },
    });
    while ((reply.mock.body as { nextCursor: string | null }).nextCursor !== null) {
      reply = await parity.call({
        method: "GET",
        path: "/activities?limit=50&cursor={cursor}",
        capture: { cursor: "nextCursor" },
      });
    }
  });
});
