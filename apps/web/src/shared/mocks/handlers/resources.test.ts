import { getResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import {
  ApiErrorBodySchema,
  ClosingSchema,
  DashboardSchema,
  ExpenseCategoryListSchema,
  ExpenseListSchema,
  ExpenseSchema,
  FixedCostListSchema,
  FixedCostSchema,
  InventoryItemListSchema,
  InventoryItemSchema,
  SalesEntrySchema,
  SalesListSchema,
  SalesSummarySchema,
} from "@chagok/contracts";

import { addDays, todayKst } from "@/shared/lib";

import { resetMockDb } from "../db";
import { handlers } from "./index";

beforeEach(() => resetMockDb());

const TODAY = todayKst();
const YESTERDAY = addDays(TODAY, -1); // 시드에서 마감한 날

async function call(method: string, path: string, body?: unknown): Promise<Response> {
  const response = await getResponse(
    handlers,
    new Request(`http://localhost:4000/api/v1${path}`, {
      method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
  if (!response) throw new Error(`핸들러가 없어요: ${method} ${path}`);
  return response;
}

async function errorOf(response: Response) {
  return ApiErrorBodySchema.parse(await response.json()).error;
}

describe("매출 API", () => {
  const sale = { businessDate: TODAY, card: 120000, cash: 30000, transfer: 0, delivery: 0 };

  it("POST는 201과 total을 주고, GET 요약·목록·대시보드가 바로 바뀌어요", async () => {
    const before = SalesSummarySchema.parse(
      await (await call("GET", `/sales/summary?date=${TODAY}`)).json(),
    );
    const res = await call("POST", "/sales", { ...sale, memo: "점심" });
    expect(res.status).toBe(201);
    expect(SalesEntrySchema.parse(await res.json())).toMatchObject({ total: 150000, memo: "점심" });

    const after = SalesSummarySchema.parse(
      await (await call("GET", `/sales/summary?date=${TODAY}`)).json(),
    );
    expect(after.total).toBe(before.total + 150000);
    expect(after.salesByMethod.card).toBe(before.salesByMethod.card + 120000);

    const list = SalesListSchema.parse(
      await (await call("GET", `/sales?from=${TODAY}&to=${TODAY}`)).json(),
    );
    expect(list.items[0]?.total).toBe(150000);

    const dashboard = DashboardSchema.parse(await (await call("GET", "/dashboard")).json());
    expect(dashboard.today.sales).toBe(after.total);
    expect(dashboard.recentActivities[0]?.type).toBe("sale.created");
  });

  it("검증 실패는 400 VALIDATION_ERROR와 필드별 details예요", async () => {
    const res = await call("POST", "/sales", { ...sale, card: 0, cash: 0 });
    expect(res.status).toBe(400);
    const error = await errorOf(res);
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.message).toBe("금액을 하나 이상 입력해 주세요");
    expect(error.details).toEqual([{ path: ["total"], message: "금액을 하나 이상 입력해 주세요" }]);
  });

  it("JSON이 아닌 본문도 VALIDATION_ERROR예요", async () => {
    const res = await getResponse(
      handlers,
      new Request("http://localhost:4000/api/v1/sales", { method: "POST", body: "nope" }),
    );
    expect(res?.status).toBe(400);
  });

  it("기간이 92일을 넘으면 400이에요", async () => {
    const res = await call("GET", `/sales?from=${addDays(TODAY, -92)}&to=${TODAY}`);
    expect(res.status).toBe(400);
    expect((await errorOf(res)).message).toBe("기간은 92일까지 볼 수 있어요");
  });

  it("마감한 날은 POST·PATCH·DELETE 모두 409 DAY_CLOSED예요", async () => {
    const post = await call("POST", "/sales", { ...sale, businessDate: YESTERDAY });
    expect(post.status).toBe(409);
    expect((await errorOf(post)).code).toBe("DAY_CLOSED");

    const list = SalesListSchema.parse(
      await (await call("GET", `/sales?from=${YESTERDAY}&to=${YESTERDAY}`)).json(),
    );
    const id = list.items[0]?.id ?? "";
    expect((await errorOf(await call("PATCH", `/sales/${id}`, { memo: "x" }))).code).toBe(
      "DAY_CLOSED",
    );
    expect((await errorOf(await call("DELETE", `/sales/${id}`))).code).toBe("DAY_CLOSED");
  });

  it("PATCH·DELETE: 수정하고 204로 삭제해요, 없는 id는 404예요", async () => {
    const created = SalesEntrySchema.parse(await (await call("POST", "/sales", sale)).json());
    const patched = await call("PATCH", `/sales/${created.id}`, { cash: 0, delivery: 5000 });
    expect(SalesEntrySchema.parse(await patched.json())).toMatchObject({ total: 125000 });

    const deleted = await call("DELETE", `/sales/${created.id}`);
    expect(deleted.status).toBe(204);
    expect(await deleted.text()).toBe("");
    expect((await call("DELETE", `/sales/${created.id}`)).status).toBe(404);
    expect((await call("PATCH", "/sales/none", { memo: "x" })).status).toBe(404);
  });

  it("?__error=DAY_CLOSED는 쓰기에도 먹어요", async () => {
    const res = await call("POST", "/sales?__error=DAY_CLOSED", sale);
    expect(res.status).toBe(409);
  });
});

describe("지출·카테고리 API", () => {
  it("지출 POST 201, 목록 categoryId 필터", async () => {
    const res = await call("POST", "/expenses", {
      businessDate: TODAY,
      categoryId: "c_1",
      amount: 85000,
      memo: "원두",
    });
    expect(res.status).toBe(201);
    expect(ExpenseSchema.parse(await res.json()).categoryName).toBe("재료비");
    const list = ExpenseListSchema.parse(
      await (await call("GET", `/expenses?from=${TODAY}&to=${TODAY}&categoryId=c_1`)).json(),
    );
    expect(list.items.every((e) => e.categoryId === "c_1")).toBe(true);
  });

  it("금액 0은 400, 마감한 날은 409예요", async () => {
    const zero = await call("POST", "/expenses", {
      businessDate: TODAY,
      categoryId: "c_1",
      amount: 0,
    });
    expect(zero.status).toBe(400);
    expect((await errorOf(zero)).details?.[0]?.path).toEqual(["amount"]);
    const closed = await call("POST", "/expenses", {
      businessDate: YESTERDAY,
      categoryId: "c_1",
      amount: 1000,
    });
    expect((await errorOf(closed)).code).toBe("DAY_CLOSED");
  });

  it("카테고리: 추가 201, 중복 409 CONFLICT, 보관 204, 마지막 하나는 409", async () => {
    const created = await call("POST", "/expense-categories", { name: "포장재" });
    expect(created.status).toBe(201);
    expect(await created.json()).toEqual({
      id: "c_7",
      name: "포장재",
      sortOrder: 6,
      isDefault: false,
      vatDeductible: false,
    });

    const dup = await call("POST", "/expense-categories", { name: "포장재" });
    expect(dup.status).toBe(409);
    expect(await errorOf(dup)).toMatchObject({
      code: "CONFLICT",
      message: "이미 있는 카테고리예요",
    });

    const renamed = await call("PATCH", "/expense-categories/c_7", { name: "봉투" });
    expect(renamed.status).toBe(200);

    const deductible = await call("PATCH", "/expense-categories/c_7", { vatDeductible: true });
    expect(deductible.status).toBe(200);
    expect(await deductible.json()).toMatchObject({ name: "봉투", vatDeductible: true });
    expect((await call("PATCH", "/expense-categories/c_7", { vatDeductible: "yes" })).status).toBe(
      400,
    );

    for (const id of ["c_1", "c_2", "c_3", "c_4", "c_5", "c_6"]) {
      expect((await call("DELETE", `/expense-categories/${id}`)).status).toBe(204);
    }
    const last = await call("DELETE", "/expense-categories/c_7");
    expect(last.status).toBe(409);
    expect((await errorOf(last)).message).toBe("카테고리는 하나 이상 있어야 해요");

    const list = ExpenseCategoryListSchema.parse(
      await (await call("GET", "/expense-categories")).json(),
    );
    expect(list.items.map((c) => c.name)).toEqual(["봉투"]);
  });

  it("이름이 비면 400이에요", async () => {
    expect((await call("POST", "/expense-categories", { name: " " })).status).toBe(400);
  });
});

describe("월 고정비 API", () => {
  it("GET은 시드 세 가지를 줘요", async () => {
    const list = FixedCostListSchema.parse(await (await call("GET", "/fixed-costs")).json());
    expect(list.items.map((cost) => [cost.name, cost.amount])).toEqual([
      ["인터넷·전화", 44_000],
      ["화재보험", 30_000],
      ["포스기 대여", 33_000],
    ]);
  });

  it("추가 201, 수정 200(보낸 필드만), 삭제 204 후 목록에서 빠져요", async () => {
    const created = await call("POST", "/fixed-costs", { name: " 청소 용역 ", amount: 50_000 });
    expect(created.status).toBe(201);
    expect(FixedCostSchema.parse(await created.json())).toEqual({
      id: "fc_4",
      name: "청소 용역",
      amount: 50_000,
    });

    const patched = await call("PATCH", "/fixed-costs/fc_4", { amount: 60_000 });
    expect(await patched.json()).toEqual({ id: "fc_4", name: "청소 용역", amount: 60_000 });

    expect((await call("DELETE", "/fixed-costs/fc_4")).status).toBe(204);
    const list = FixedCostListSchema.parse(await (await call("GET", "/fixed-costs")).json());
    expect(list.items).toHaveLength(3);
  });

  it("검증 오류는 400(필드 경로), 없거나 보관된 id는 404예요", async () => {
    const bad = await call("POST", "/fixed-costs", { name: " ", amount: 0 });
    expect(bad.status).toBe(400);
    expect((await errorOf(bad)).details?.map((d) => d.path[0])).toEqual(["name", "amount"]);
    expect((await call("PATCH", "/fixed-costs/fc_1", {})).status).toBe(400);

    expect((await call("PATCH", "/fixed-costs/nope", { amount: 1 })).status).toBe(404);
    expect((await call("DELETE", "/fixed-costs/fc_1")).status).toBe(204);
    expect((await call("DELETE", "/fixed-costs/fc_1")).status).toBe(404);
    expect((await call("PATCH", "/fixed-costs/fc_1", { amount: 1 })).status).toBe(404);
  });
});

describe("재고 API", () => {
  it("품목 추가 201, lowStock 필터, 조정이 갱신된 품목을 줘요", async () => {
    const created = await call("POST", "/inventory-items", {
      name: "우유2",
      unit: "L",
      quantity: 10,
      minQuantity: 5,
    });
    expect(created.status).toBe(201);
    const item = InventoryItemSchema.parse(await created.json());
    expect(item.isLow).toBe(false);

    const adjusted = await call("POST", `/inventory-items/${item.id}/adjustments`, { delta: -3 });
    expect(adjusted.status).toBe(201);
    expect(InventoryItemSchema.parse(await adjusted.json())).toMatchObject({ quantity: 7 });

    const low = InventoryItemListSchema.parse(
      await (await call("GET", "/inventory-items?lowStock=true")).json(),
    );
    expect(low.items.every((i) => i.isLow)).toBe(true);
    expect(low.items.some((i) => i.id === item.id)).toBe(false);
    expect((await call("GET", "/inventory-items?lowStock=maybe")).status).toBe(400);
  });

  it("0 미만 조정은 409 INSUFFICIENT_STOCK, delta 0은 400이에요", async () => {
    const list = InventoryItemListSchema.parse(
      await (await call("GET", "/inventory-items")).json(),
    );
    const id = list.items[0]?.id ?? "";
    const res = await call("POST", `/inventory-items/${id}/adjustments`, { delta: -1_000_000 });
    expect(res.status).toBe(409);
    expect((await errorOf(res)).code).toBe("INSUFFICIENT_STOCK");
    const zero = await call("POST", `/inventory-items/${id}/adjustments`, { delta: 0 });
    expect(zero.status).toBe(400);
    expect((await call("POST", "/inventory-items/none/adjustments", { delta: 1 })).status).toBe(
      404,
    );
  });

  it("PATCH로 수량은 바꿀 수 없고, DELETE는 204(보관)예요", async () => {
    const list = InventoryItemListSchema.parse(
      await (await call("GET", "/inventory-items")).json(),
    );
    const id = list.items[0]?.id ?? "";
    expect((await call("PATCH", `/inventory-items/${id}`, { quantity: 1 })).status).toBe(400);
    expect((await call("PATCH", `/inventory-items/${id}`, { name: "새 이름" })).status).toBe(200);
    expect((await call("DELETE", `/inventory-items/${id}`)).status).toBe(204);
    const after = InventoryItemListSchema.parse(
      await (await call("GET", "/inventory-items")).json(),
    );
    expect(after.items.some((i) => i.id === id)).toBe(false);
  });
});

describe("GET /closings/:date", () => {
  it("마감한 날은 closed, 오늘은 open 미리보기예요", async () => {
    const closed = ClosingSchema.parse(await (await call("GET", `/closings/${YESTERDAY}`)).json());
    expect(closed.status).toBe("closed");
    const open = ClosingSchema.parse(await (await call("GET", `/closings/${TODAY}`)).json());
    expect(open).toMatchObject({ status: "open", cashCounted: null });
  });

  it("날짜 형식이 틀리면 400이에요", async () => {
    expect((await call("GET", "/closings/2026-02-31")).status).toBe(400);
    expect((await call("GET", "/closings/hello")).status).toBe(400);
  });
});
