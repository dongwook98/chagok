// 쓰기 동등성: 같은 순서로 같은 쓰기 요청을 두 서버에 보내고, 매번 응답을 비교한 뒤
// 이어서 조회(목록·합계·대시보드·운영 기록)가 똑같이 바뀌었는지 봐요. 상태가 필요한 오류(DAY_CLOSED·CONFLICT·INSUFFICIENT_STOCK)도 이 흐름 안에 있어요.
//
// 순서 주의: 목업은 새 id를 `최대 번호 + 1`로 매겨요. 가장 최근에 만든 것을 지운 뒤에 또 만들면 같은 id를 다시 쓰기 때문에
// (api는 매번 새 id) 지울 때는 더 최근에 만든 것이 남아 있는 걸 지워요.
import { describe, it } from "vitest";

import type { Parity } from "../src/harness";
import { day, EMPTY_DAY, TODAY, UNCLOSED_DAY, useParity } from "./support";

const parity = useParity();

/** 쓰기 뒤에 같이 확인하는 조회들 */
async function readBack(
  p: Parity,
  options: { dates?: string[]; closings?: string[]; activities?: boolean } = {},
) {
  const dates = options.dates ?? [TODAY];
  for (const date of dates) {
    await p.call({ method: "GET", path: `/sales?from=${date}&to=${date}` });
    await p.call({ method: "GET", path: `/sales/summary?date=${date}` });
    await p.call({ method: "GET", path: `/expenses?from=${date}&to=${date}` });
  }
  await p.call({ method: "GET", path: `/dashboard?date=${TODAY}&range=7` });
  for (const date of options.closings ?? []) {
    await p.call({ method: "GET", path: `/closings/${date}` });
  }
  if (options.activities !== false) {
    await p.call({ method: "GET", path: "/activities?limit=10" });
  }
}

/** 운영 기록을 처음부터 끝까지 넘겨 봐요 */
async function readAllActivities(p: Parity, limit: number) {
  let reply = await p.call({
    method: "GET",
    path: `/activities?limit=${limit}`,
    capture: { cursor: "nextCursor" },
  });
  let pages = 1;
  while ((reply.mock.body as { nextCursor: string | null }).nextCursor !== null) {
    reply = await p.call({
      method: "GET",
      path: `/activities?limit=${limit}&cursor={cursor}`,
      capture: { cursor: "nextCursor" },
    });
    pages += 1;
    if (pages > 200) throw new Error("운영 기록 페이지가 끝나지 않아요");
  }
}

describe("준비: 카테고리 id", () => {
  it("GET /expense-categories", async () => {
    await parity.call({
      method: "GET",
      path: "/expense-categories",
      capture: {
        cat1: "items.0.id",
        cat2: "items.1.id",
        cat3: "items.2.id",
        cat4: "items.3.id",
        cat5: "items.4.id",
        cat6: "items.5.id",
      },
    });
  });
});

describe("매장 설정", () => {
  it("PATCH /store — 이름·업종·기본 시작 시재", async () => {
    await parity.call({
      method: "PATCH",
      path: "/store",
      body: { name: "  차곡 베이커리  ", businessType: "bakery", defaultStartingCash: 70_000 },
    });
    await parity.call({ method: "GET", path: "/store" });
    await parity.call({ method: "GET", path: "/auth/me" });
  });

  it("PATCH /store — 일부만 (시작 시재만)", async () => {
    await parity.call({ method: "PATCH", path: "/store", body: { defaultStartingCash: 60_000 } });
    await parity.call({ method: "GET", path: "/store" });
  });

  it("PATCH /store — 과세 유형만", async () => {
    await parity.call({ method: "PATCH", path: "/store", body: { taxType: "simplified" } });
    await parity.call({ method: "GET", path: "/store" });
    await parity.call({ method: "GET", path: "/auth/me" });
    await parity.call({ method: "PATCH", path: "/store", body: { taxType: "unknown" } });
    await parity.call({ method: "GET", path: "/store" });
  });

  it("마감 미리보기가 기본 시작 시재를 따라가요", async () => {
    await parity.call({ method: "GET", path: `/closings/${TODAY}` });
  });
});

describe("매출 쓰기", () => {
  it("POST /sales — 오늘 두 건, 마감 깜빡한 날 한 건", async () => {
    await parity.call({
      method: "POST",
      path: "/sales",
      body: {
        businessDate: TODAY,
        card: 12_000,
        cash: 5_000,
        transfer: 0,
        delivery: 3_000,
        memo: "쓰기 테스트",
      },
      capture: { sale1: "id" },
    });
    await parity.call({
      method: "POST",
      path: "/sales",
      body: { businessDate: TODAY, card: 4_500, cash: 0, transfer: 0, delivery: 0 },
      capture: { sale2: "id" },
    });
    await parity.call({
      method: "POST",
      path: "/sales",
      body: {
        businessDate: UNCLOSED_DAY,
        card: 0,
        cash: 20_000,
        transfer: 0,
        delivery: 0,
        memo: "",
      },
      capture: { sale3: "id" },
    });
    await readBack(parity, { dates: [TODAY, UNCLOSED_DAY], closings: [TODAY, UNCLOSED_DAY] });
  });

  it("PATCH /sales/:id — 일부 필드·메모 지우기·날짜 옮기기", async () => {
    await parity.call({ method: "PATCH", path: "/sales/{sale1}", body: { cash: 7_000 } });
    await parity.call({ method: "PATCH", path: "/sales/{sale1}", body: { memo: null } });
    await parity.call({
      method: "PATCH",
      path: "/sales/{sale2}",
      body: { businessDate: UNCLOSED_DAY },
    });
    await parity.call({
      method: "PATCH",
      path: "/sales/{sale1}",
      body: { card: 1_000, cash: 2_000, transfer: 3_000, delivery: 4_000, memo: "전부 수정" },
    });
    // 일부만 보내서 기존 값과 합친 결과가 모두 0이 되는 경우
    await parity.call({
      method: "PATCH",
      path: "/sales/{sale3}",
      body: { cash: 0 },
    });
    await readBack(parity, { dates: [TODAY, UNCLOSED_DAY] });
  });

  it("DELETE /sales/:id", async () => {
    await parity.call({ method: "DELETE", path: "/sales/{sale2}" });
    await parity.call({ method: "DELETE", path: "/sales/{sale2}" }); // 이미 지움 → NOT_FOUND
    await readBack(parity, { dates: [TODAY, UNCLOSED_DAY] });
  });
});

describe("지출·카테고리 쓰기", () => {
  it("POST /expenses — 기본 카테고리로 두 건", async () => {
    await parity.call({
      method: "POST",
      path: "/expenses",
      body: { businessDate: TODAY, categoryId: "{cat1}", amount: 30_000, memo: "쓰기 테스트" },
      capture: { exp1: "id" },
    });
    await parity.call({
      method: "POST",
      path: "/expenses",
      body: { businessDate: UNCLOSED_DAY, categoryId: "{cat2}", amount: 120_000 },
      capture: { exp2: "id" },
    });
    await readBack(parity, { dates: [TODAY, UNCLOSED_DAY] });
  });

  it("PATCH /expenses/:id — 금액·카테고리·메모·날짜", async () => {
    await parity.call({
      method: "PATCH",
      path: "/expenses/{exp1}",
      body: { amount: 45_000, categoryId: "{cat3}" },
    });
    await parity.call({ method: "PATCH", path: "/expenses/{exp1}", body: { memo: null } });
    await parity.call({
      method: "PATCH",
      path: "/expenses/{exp2}",
      body: { businessDate: day(-2), memo: "날짜 옮김" },
    });
    await parity.call({
      method: "PATCH",
      path: "/expenses/{exp1}",
      body: { categoryId: "no-such-category" },
    });
    await readBack(parity, { dates: [TODAY, day(-2), UNCLOSED_DAY] });
  });

  it("POST·PATCH /expense-categories — 추가·이름 변경·순서", async () => {
    await parity.call({
      method: "POST",
      path: "/expense-categories",
      body: { name: "포장재" },
      capture: { catNew: "id" },
    });
    await parity.call({
      method: "POST",
      path: "/expense-categories",
      body: { name: "  배달용기  " },
      capture: { catTrim: "id" },
    });
    await parity.call({ method: "GET", path: "/expense-categories" });
    await parity.call({
      method: "PATCH",
      path: "/expense-categories/{catNew}",
      body: { name: "포장·배달재" },
    });
    // 자기 이름 그대로는 중복이 아니에요
    await parity.call({
      method: "PATCH",
      path: "/expense-categories/{catNew}",
      body: { name: "포장·배달재" },
    });
    await parity.call({
      method: "PATCH",
      path: "/expense-categories/{catTrim}",
      // 표시 순서가 같은 카테고리끼리의 순서는 명세에 없어서(목업은 입력순, api는 id순) 겹치지 않는 값을 써요
      body: { sortOrder: 99 },
    });
    await parity.call({ method: "GET", path: "/expense-categories" });
    await parity.call({ method: "GET", path: "/activities?limit=5" });
  });

  it("PATCH /expense-categories — 부가세 공제 대상만 바꾸고, 이름을 바꿔도 값이 남아요", async () => {
    await parity.call({
      method: "PATCH",
      path: "/expense-categories/{cat1}",
      body: { vatDeductible: false },
    });
    await parity.call({
      method: "PATCH",
      path: "/expense-categories/{cat2}",
      body: { vatDeductible: true },
    });
    await parity.call({
      method: "PATCH",
      path: "/expense-categories/{cat1}",
      body: { name: "원재료비" },
    });
    await parity.call({ method: "GET", path: "/expense-categories" });
    // 뒤의 이름 중복·마지막 카테고리 시나리오가 "재료비"를 써서 되돌려요
    await parity.call({
      method: "PATCH",
      path: "/expense-categories/{cat1}",
      body: { name: "재료비" },
    });
    await parity.call({ method: "GET", path: "/activities?limit=5" });
  });

  it("카테고리 이름 중복은 CONFLICT", async () => {
    await parity.call({ method: "POST", path: "/expense-categories", body: { name: "재료비" } });
    await parity.call({ method: "POST", path: "/expense-categories", body: { name: " 배달용기" } });
    await parity.call({
      method: "PATCH",
      path: "/expense-categories/{catNew}",
      body: { name: "인건비" },
    });
    await parity.call({ method: "GET", path: "/expense-categories" });
  });

  it("새 카테고리로 지출 → 보관(DELETE) → 목록·대시보드·지출에 어떻게 보이는지", async () => {
    await parity.call({
      method: "POST",
      path: "/expenses",
      body: { businessDate: TODAY, categoryId: "{catNew}", amount: 8_000, memo: "포장지" },
      capture: { exp3: "id" },
    });
    await parity.call({
      method: "GET",
      path: `/expenses?from=${day(-29)}&to=${TODAY}&categoryId={catNew}`,
    });
    await parity.call({ method: "DELETE", path: "/expense-categories/{catNew}" });
    await parity.call({ method: "DELETE", path: "/expense-categories/{catNew}" }); // 이미 보관 → NOT_FOUND
    await parity.call({
      method: "PATCH",
      path: "/expense-categories/{catNew}",
      body: { name: "다시 이름" },
    });
    await parity.call({ method: "GET", path: "/expense-categories" });
    await parity.call({ method: "GET", path: `/expenses?from=${TODAY}&to=${TODAY}` });
    await parity.call({
      method: "GET",
      path: `/expenses?from=${day(-29)}&to=${TODAY}&categoryId={catNew}`,
    });
    await parity.call({ method: "GET", path: `/dashboard?date=${TODAY}&range=30` });
    // 보관된 카테고리로 새 지출은 막혀요
    await parity.call({
      method: "POST",
      path: "/expenses",
      body: { businessDate: TODAY, categoryId: "{catNew}", amount: 1_000 },
    });
    // 이미 쓴 지출은 그 카테고리 이름을 그대로 보여줘요 (금액만 바꾸기)
    await parity.call({ method: "PATCH", path: "/expenses/{exp3}", body: { amount: 9_000 } });
    // 보관된 이름은 다시 쓸 수 있어요
    await parity.call({
      method: "POST",
      path: "/expense-categories",
      body: { name: "포장·배달재" },
      capture: { catAgain: "id" },
    });
    await parity.call({ method: "GET", path: "/expense-categories" });
    await parity.call({ method: "GET", path: "/activities?limit=10" });
  });

  it("DELETE /expenses/:id", async () => {
    await parity.call({ method: "DELETE", path: "/expenses/{exp1}" });
    await parity.call({ method: "DELETE", path: "/expenses/{exp1}" });
    await readBack(parity, { dates: [TODAY] });
  });
});

describe("재고 쓰기", () => {
  it("POST /inventory-items — 추가", async () => {
    await parity.call({
      method: "POST",
      path: "/inventory-items",
      body: { name: "  시럽  ", unit: "L", quantity: 3, minQuantity: 2 },
      capture: { item1: "id" },
    });
    await parity.call({
      method: "POST",
      path: "/inventory-items",
      body: { name: "냅킨", unit: "ea", quantity: 1.5, minQuantity: 0 },
      capture: { item2: "id" },
    });
    await parity.call({ method: "GET", path: "/inventory-items" });
    await parity.call({ method: "GET", path: "/inventory-items?lowStock=true" });
  });

  it("PATCH /inventory-items/:id — 이름·단위·최소 수량", async () => {
    await parity.call({
      method: "PATCH",
      path: "/inventory-items/{item1}",
      body: { minQuantity: 5 },
    });
    await parity.call({ method: "GET", path: "/inventory-items?lowStock=true" });
    await parity.call({
      method: "PATCH",
      path: "/inventory-items/{item1}",
      body: { name: "바닐라 시럽", unit: "kg" },
    });
    // 수량은 조정으로만 바꿔요
    await parity.call({ method: "PATCH", path: "/inventory-items/{item1}", body: { quantity: 9 } });
    await parity.call({ method: "GET", path: "/inventory-items" });
  });

  it("POST /inventory-items/:id/adjustments — 조정·INSUFFICIENT_STOCK", async () => {
    await parity.call({
      method: "POST",
      path: "/inventory-items/{item1}/adjustments",
      body: { delta: 10 },
    });
    await parity.call({
      method: "POST",
      path: "/inventory-items/{item1}/adjustments",
      body: { delta: -2.5 },
    });
    await parity.call({
      method: "POST",
      path: "/inventory-items/{item1}/adjustments",
      body: { delta: -30 },
    });
    // 소수 합산 (0.1 + 0.2 같은 부동소수 오차가 안 나야 해요)
    await parity.call({
      method: "POST",
      path: "/inventory-items/{item2}/adjustments",
      body: { delta: 0.1 },
    });
    await parity.call({
      method: "POST",
      path: "/inventory-items/{item2}/adjustments",
      body: { delta: 0.2 },
    });
    // 남은 수량만큼 정확히 줄이면 0이 돼요
    await parity.call({
      method: "POST",
      path: "/inventory-items/{item2}/adjustments",
      body: { delta: -1.8 },
    });
    await parity.call({
      method: "POST",
      path: "/inventory-items/{item2}/adjustments",
      body: { delta: -0.01 },
    });
    await parity.call({ method: "GET", path: "/inventory-items" });
    await parity.call({ method: "GET", path: "/inventory-items?lowStock=true" });
    await parity.call({ method: "GET", path: `/dashboard?date=${TODAY}&range=7` });
    await parity.call({ method: "GET", path: "/activities?limit=10" });
  });

  it("시드 품목을 조정한 뒤에도 목록·대시보드의 품목 순서는 추가한 순서예요", async () => {
    // 행을 고치면 DB의 물리 순서가 바뀌어요. ORDER BY가 없는 조회는 여기서 순서가 달라져요
    await parity.call({
      method: "GET",
      path: "/inventory-items",
      capture: { seedItem1: "items.0.id", seedItem2: "items.1.id" },
    });
    await parity.call({
      method: "POST",
      path: "/inventory-items/{seedItem1}/adjustments",
      body: { delta: 0.5 },
    });
    await parity.call({
      method: "POST",
      path: "/inventory-items/{seedItem2}/adjustments",
      body: { delta: -0.5 },
    });
    await parity.call({ method: "GET", path: "/inventory-items" });
    await parity.call({ method: "GET", path: "/inventory-items?lowStock=true" });
    await parity.call({ method: "GET", path: `/dashboard?date=${TODAY}&range=7` });
  });

  it("DELETE /inventory-items/:id — 지운 뒤에는 NOT_FOUND", async () => {
    await parity.call({ method: "DELETE", path: "/inventory-items/{item1}" });
    await parity.call({ method: "DELETE", path: "/inventory-items/{item1}" });
    await parity.call({
      method: "POST",
      path: "/inventory-items/{item1}/adjustments",
      body: { delta: 1 },
    });
    await parity.call({ method: "PATCH", path: "/inventory-items/{item1}", body: { name: "x" } });
    await parity.call({ method: "GET", path: "/inventory-items" });
  });
});

describe("마감", () => {
  it("마감 전 미리보기 (방금 입력한 매출·지출이 반영돼요)", async () => {
    await parity.call({ method: "GET", path: `/closings/${TODAY}` });
    await parity.call({ method: "GET", path: `/closings/${UNCLOSED_DAY}` });
    await parity.call({ method: "GET", path: `/closings/${day(-2)}` });
  });

  it("POST /closings/:date — 마감하기", async () => {
    await parity.call({
      method: "POST",
      path: `/closings/${TODAY}`,
      body: { startingCash: 60_000, cashCounted: 66_000, memo: "마감 테스트" },
    });
    await parity.call({ method: "GET", path: `/closings/${TODAY}` });
    await parity.call({ method: "GET", path: `/dashboard?date=${TODAY}&range=7` });
    await parity.call({ method: "GET", path: "/activities?limit=5" });
  });

  it("마감한 날은 DAY_CLOSED (매출·지출 추가·수정·삭제, 마감한 날로 옮기기)", async () => {
    await parity.call({
      method: "POST",
      path: "/sales",
      body: { businessDate: TODAY, card: 1_000, cash: 0, transfer: 0, delivery: 0 },
    });
    await parity.call({ method: "PATCH", path: "/sales/{sale1}", body: { card: 9_000 } });
    await parity.call({ method: "DELETE", path: "/sales/{sale1}" });
    await parity.call({
      method: "PATCH",
      path: "/sales/{sale3}",
      body: { businessDate: TODAY },
    });
    await parity.call({
      method: "PATCH",
      path: "/sales/{sale1}",
      body: { businessDate: UNCLOSED_DAY },
    });
    await parity.call({
      method: "POST",
      path: "/expenses",
      body: { businessDate: TODAY, categoryId: "{cat1}", amount: 1_000 },
    });
    await parity.call({ method: "PATCH", path: "/expenses/{exp3}", body: { amount: 1_000 } });
    await parity.call({ method: "DELETE", path: "/expenses/{exp3}" });
    await parity.call({
      method: "PATCH",
      path: "/expenses/{exp2}",
      body: { businessDate: TODAY },
    });
    // 마감한 날 읽기는 그대로 돼요
    await readBack(parity, { dates: [TODAY], closings: [TODAY] });
  });

  it("이미 마감한 날은 CONFLICT", async () => {
    await parity.call({
      method: "POST",
      path: `/closings/${TODAY}`,
      body: { startingCash: 50_000, cashCounted: 50_000 },
    });
    await parity.call({
      method: "POST",
      path: `/closings/${day(-1)}`,
      body: { startingCash: 50_000, cashCounted: 50_000 },
    });
  });

  it("POST /closings/:date/reopen — 다시 열기", async () => {
    await parity.call({ method: "POST", path: `/closings/${TODAY}/reopen` });
    await parity.call({ method: "GET", path: `/closings/${TODAY}` });
    await parity.call({ method: "GET", path: `/dashboard?date=${TODAY}&range=7` });
    // 열려 있는 날·마감한 적 없는 날을 또 열기
    await parity.call({ method: "POST", path: `/closings/${TODAY}/reopen` });
    await parity.call({ method: "POST", path: `/closings/${UNCLOSED_DAY}/reopen` });
    await parity.call({ method: "POST", path: `/closings/${EMPTY_DAY}/reopen` });
    await parity.call({ method: "POST", path: `/closings/${day(-6)}/reopen` });
    await parity.call({ method: "POST", path: "/closings/nope/reopen" });
  });

  it("다시 연 날은 수정할 수 있고, 다시 마감하면 값이 새로 계산돼요", async () => {
    await parity.call({ method: "PATCH", path: "/sales/{sale1}", body: { card: 9_000 } });
    await parity.call({
      method: "POST",
      path: "/expenses",
      body: { businessDate: TODAY, categoryId: "{cat1}", amount: 2_500 },
      capture: { exp4: "id" },
    });
    await parity.call({ method: "GET", path: `/closings/${TODAY}` });
    await parity.call({
      method: "POST",
      path: `/closings/${TODAY}`,
      body: { startingCash: 50_000, cashCounted: 40_000 },
    });
    await parity.call({ method: "GET", path: `/closings/${TODAY}` });
    await readBack(parity, { dates: [TODAY], closings: [] });
  });

  it("마감 깜빡한 날·기록 없는 날·내일 마감하기", async () => {
    await parity.call({
      method: "POST",
      path: `/closings/${UNCLOSED_DAY}`,
      body: { startingCash: 0, cashCounted: 20_000, memo: null },
    });
    await parity.call({ method: "GET", path: `/closings/${UNCLOSED_DAY}` });
    await parity.call({
      method: "POST",
      path: `/closings/${EMPTY_DAY}`,
      body: { startingCash: 0, cashCounted: 0 },
    });
    await parity.call({ method: "GET", path: `/closings/${EMPTY_DAY}` });
    await parity.call({
      method: "POST",
      path: `/closings/${day(1)}`,
      body: { startingCash: 10_000, cashCounted: 10_000 },
    });
    await parity.call({ method: "GET", path: `/closings/${day(1)}` });
  });

  it("시드의 마감한 날을 다시 열고 다시 마감해요", async () => {
    await parity.call({ method: "POST", path: `/closings/${day(-1)}/reopen` });
    await parity.call({ method: "GET", path: `/closings/${day(-1)}` });
    await parity.call({
      method: "POST",
      path: `/closings/${day(-1)}`,
      body: { startingCash: 50_000, cashCounted: 123_000, memo: "다시 마감" },
    });
    await parity.call({ method: "GET", path: `/closings/${day(-1)}` });
    await parity.call({ method: "GET", path: `/dashboard?date=${day(-1)}&range=30` });
  });
});

// 시드의 고정비는 건드리지 않고 새로 만든 것만 바꿔요 (뒤 시나리오가 같은 상태를 써요). 지울 때는 더 최근에 만든 것이 남아 있는 걸 먼저 지워요
describe("월 고정비", () => {
  it("추가(공백 정리·같은 이름 허용·금액 상한) → 수정(보낸 필드만) → 목록", async () => {
    await parity.call({ method: "GET", path: "/fixed-costs" });
    await parity.call({
      method: "POST",
      path: "/fixed-costs",
      body: { name: "  청소 용역 ", amount: 55_000 },
      capture: { fcNew: "id" },
    });
    await parity.call({
      method: "POST",
      path: "/fixed-costs",
      body: { name: "청소 용역", amount: 9_999_999_999 },
      capture: { fcDup: "id" },
    });
    await parity.call({ method: "GET", path: "/fixed-costs" });
    await parity.call({ method: "PATCH", path: "/fixed-costs/{fcNew}", body: { amount: 60_000 } });
    await parity.call({
      method: "PATCH",
      path: "/fixed-costs/{fcNew}",
      body: { name: " 시설 청소 " },
    });
    await parity.call({
      method: "PATCH",
      path: "/fixed-costs/{fcNew}",
      body: { name: "청소 용역", amount: 58_000 },
    });
    await parity.call({ method: "PATCH", path: "/fixed-costs/{fcNew}", body: {} });
    await parity.call({ method: "PATCH", path: "/fixed-costs/{fcNew}", body: { amount: 0 } });
    await parity.call({ method: "GET", path: "/fixed-costs" });
    await parity.call({ method: "GET", path: "/activities?limit=5" });
  });

  it("삭제 = 보관: 목록에서 빠지고, 보관된 것은 수정·삭제할 수 없어요", async () => {
    await parity.call({ method: "DELETE", path: "/fixed-costs/{fcNew}" });
    await parity.call({ method: "DELETE", path: "/fixed-costs/{fcNew}" }); // 이미 보관 → NOT_FOUND
    await parity.call({ method: "PATCH", path: "/fixed-costs/{fcNew}", body: { name: "다시" } });
    await parity.call({ method: "GET", path: "/fixed-costs" });
    await parity.call({ method: "DELETE", path: "/fixed-costs/{fcDup}" });
    await parity.call({ method: "GET", path: "/fixed-costs" });
  });
});

describe("모든 쓰기 뒤의 전체 모습", () => {
  it("대시보드", async () => {
    await parity.call({ method: "GET", path: "/dashboard" });
    await parity.call({ method: "GET", path: "/dashboard?range=30" });
    await parity.call({ method: "GET", path: `/dashboard?date=${UNCLOSED_DAY}&range=30` });
  });

  it("목록", async () => {
    await parity.call({ method: "GET", path: `/sales?from=${day(-29)}&to=${TODAY}` });
    await parity.call({ method: "GET", path: `/expenses?from=${day(-29)}&to=${TODAY}` });
    await parity.call({ method: "GET", path: "/expense-categories" });
    await parity.call({ method: "GET", path: "/inventory-items" });
    await parity.call({ method: "GET", path: "/store" });
  });

  it("운영 기록 — 끝까지 (20건·50건·1건 단위)", async () => {
    await readAllActivities(parity, 20);
    await readAllActivities(parity, 50);
    await parity.call({ method: "GET", path: "/activities?limit=1" });
  });
});

describe("마지막 카테고리는 보관할 수 없어요", () => {
  it("나머지를 모두 보관한 뒤 마지막 하나를 보관하면 오류", async () => {
    for (const variable of ["cat2", "cat3", "cat4", "cat5", "cat6", "catTrim", "catAgain"]) {
      await parity.call({ method: "DELETE", path: `/expense-categories/{${variable}}` });
    }
    await parity.call({ method: "GET", path: "/expense-categories" });
    await parity.call({ method: "DELETE", path: "/expense-categories/{cat1}" });
    await parity.call({ method: "GET", path: "/expense-categories" });
    await parity.call({ method: "GET", path: `/dashboard?date=${TODAY}&range=30` });
  });
});
