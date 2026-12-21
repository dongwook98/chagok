import { describe, expect, it } from "vitest";

import { makeQueryClient } from "@/shared/api";
import { todayKst } from "@/shared/lib";
import { setMockScenario } from "@/shared/mocks";
import { setupMockApi } from "@/shared/test";

import { defaultSalesListParams } from "../model/default-params";
import { lastMonthRange } from "../model/period";
import { prefetchSalesScreen } from "./prefetch-sales-screen";
import { salesQueries } from "./sales.queries";

setupMockApi();

const TODAY = todayKst();

function cached(client: ReturnType<typeof makeQueryClient>, range: { from: string; to: string }) {
  return client.getQueryData(salesQueries.list(range).queryKey);
}

describe("prefetchSalesScreen", () => {
  it("이번 달 매출이 있으면 이번 달만 받아요", async () => {
    const client = makeQueryClient();
    await prefetchSalesScreen(client, TODAY);
    expect(cached(client, defaultSalesListParams(TODAY))?.items.length).toBeGreaterThan(0);
    expect(cached(client, lastMonthRange(TODAY))).toBeUndefined();
  });

  it("이번 달이 비었으면 빈 화면이 읽는 지난 달도 미리 받아요 (#68)", async () => {
    setMockScenario("empty");
    const client = makeQueryClient();
    await prefetchSalesScreen(client, TODAY);
    expect(cached(client, defaultSalesListParams(TODAY))?.items).toEqual([]);
    expect(cached(client, lastMonthRange(TODAY))?.items).toEqual([]);
  });
});
