import { useQuery } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/shared/api";
import { addDays, todayKst } from "@/shared/lib";
import { createQueryWrapper, setupMockApi } from "@/shared/test";
import { toast } from "@/shared/ui";

import { salesKeys, salesQueries } from "./sales.queries";
import { useAddSale } from "./use-add-sale";
import { useDeleteSale } from "./use-delete-sale";
import { useUpdateSale } from "./use-update-sale";

setupMockApi();
afterEach(() => vi.restoreAllMocks());

const TODAY = todayKst();
const YESTERDAY = addDays(TODAY, -1); // 시드에서 마감한 날
const sale = { businessDate: TODAY, card: 120000, cash: 30000, transfer: 0, delivery: 0 };

/** 무효화 대상 캐시를 미리 채워 두고, 끝난 뒤 어느 것이 낡음(invalidated)으로 바뀌었는지 봐요 */
function seedCaches(client: ReturnType<typeof createQueryWrapper>["client"]) {
  const keys = {
    sales: salesKeys.list({ from: TODAY, to: TODAY }),
    summary: salesKeys.summary(TODAY),
    dashboard: ["dashboard", TODAY, { range: 7 }],
    closings: ["closings", TODAY],
    activities: ["activities", { limit: 20 }],
    expenses: ["expenses", { from: TODAY, to: TODAY }],
  } as const;
  for (const key of Object.values(keys)) client.setQueryData(key, { seeded: true });
  return keys;
}
const stale = (client: ReturnType<typeof createQueryWrapper>["client"], key: readonly unknown[]) =>
  client.getQueryState(key)?.isInvalidated;

describe("salesKeys · salesQueries", () => {
  it("키 모양은 ARCHITECTURE 5.1이에요", () => {
    expect(salesKeys.list({ from: "2026-12-01", to: "2026-12-18" })).toEqual([
      "sales",
      { from: "2026-12-01", to: "2026-12-18" },
    ]);
    expect(salesKeys.summary("2026-12-18")).toEqual(["sales", "summary", "2026-12-18"]);
    expect(salesKeys.summary("2026-12-18").slice(0, 1)).toEqual(salesKeys.all);
  });

  it("목록·요약을 서버 값 그대로 읽어와요", async () => {
    const { wrapper } = createQueryWrapper();
    const list = renderHook(() => useQuery(salesQueries.list({ from: TODAY, to: TODAY })), {
      wrapper,
    });
    await waitFor(() => expect(list.result.current.data?.items.length).toBeGreaterThan(0));
    const summary = renderHook(() => useQuery(salesQueries.summary(TODAY)), { wrapper });
    await waitFor(() => expect(summary.result.current.data?.total).toBeGreaterThan(0));
    const sum = list.result.current.data?.items.reduce((acc, item) => acc + item.total, 0);
    expect(summary.result.current.data?.total).toBe(sum);
  });
});

describe("useAddSale", () => {
  it("성공하면 sales·closings·dashboard·activities를 무효화하고 토스트를 띄워요", async () => {
    const success = vi.spyOn(toast, "success");
    const { client, wrapper } = createQueryWrapper();
    const keys = seedCaches(client);
    const { result } = renderHook(() => useAddSale(), { wrapper });

    await act(() => result.current.mutateAsync(sale));

    expect(success).toHaveBeenCalledWith("매출을 저장했어요");
    expect(stale(client, keys.sales)).toBe(true);
    expect(stale(client, keys.summary)).toBe(true);
    expect(stale(client, keys.closings)).toBe(true);
    expect(stale(client, keys.dashboard)).toBe(true);
    expect(stale(client, keys.activities)).toBe(true);
    expect(stale(client, keys.expenses)).toBe(false); // 다른 도메인 키는 건드리지 않아요
  });

  it("마감한 날은 DAY_CLOSED로 실패하고 마감·매출 캐시만 새로 고쳐요 (토스트 없음)", async () => {
    const success = vi.spyOn(toast, "success");
    const error = vi.spyOn(toast, "error");
    const { client, wrapper } = createQueryWrapper();
    const keys = seedCaches(client);
    const { result } = renderHook(() => useAddSale(), { wrapper });

    await act(async () => {
      await expect(
        result.current.mutateAsync({ ...sale, businessDate: YESTERDAY }),
      ).rejects.toMatchObject({
        code: "DAY_CLOSED",
      });
    });

    expect(result.current.error).toBeInstanceOf(ApiError);
    expect(success).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    expect(stale(client, keys.closings)).toBe(true);
    expect(stale(client, keys.sales)).toBe(true);
    expect(stale(client, keys.dashboard)).toBe(false);
  });

  it("검증 오류는 details와 함께 ApiError로 와요", async () => {
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useAddSale(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ ...sale, card: 0, cash: 0 })).rejects.toMatchObject(
        { code: "VALIDATION_ERROR" },
      );
    });
    expect(result.current.error).toBeInstanceOf(ApiError);
    expect((result.current.error as ApiError).details?.[0]?.path).toEqual(["total"]);
  });

  it("isPending은 무효화가 끝난 뒤에 풀려요", async () => {
    const { client, wrapper } = createQueryWrapper();
    seedCaches(client);
    const { result } = renderHook(() => useAddSale(), { wrapper });
    act(() => result.current.mutate(sale));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(client.isFetching()).toBe(0);
  });
});

describe("useUpdateSale · useDeleteSale", () => {
  async function createOne(client: ReturnType<typeof createQueryWrapper>["client"]) {
    const response = await fetch("/api/v1/sales", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(sale),
    });
    const created: { id: string } = await response.json();
    client.clear();
    return created.id;
  }

  it("수정하면 같은 키를 무효화하고 토스트를 띄워요", async () => {
    const success = vi.spyOn(toast, "success");
    const { client, wrapper } = createQueryWrapper();
    const id = await createOne(client);
    const keys = seedCaches(client);
    const { result } = renderHook(() => useUpdateSale(), { wrapper });

    await act(() => result.current.mutateAsync({ id, input: { memo: "수정" } }));

    expect(success).toHaveBeenCalledWith("매출을 수정했어요");
    expect(stale(client, keys.sales)).toBe(true);
    expect(stale(client, keys.dashboard)).toBe(true);
  });

  it("삭제하면 무효화하고, 마감한 날이면 토스트 없이 DAY_CLOSED예요", async () => {
    const success = vi.spyOn(toast, "success");
    const error = vi.spyOn(toast, "error");
    const { client, wrapper } = createQueryWrapper();
    const id = await createOne(client);
    const keys = seedCaches(client);
    const { result } = renderHook(() => useDeleteSale(), { wrapper });

    await act(() => result.current.mutateAsync(id));
    expect(success).toHaveBeenCalledWith("매출을 삭제했어요");
    expect(stale(client, keys.sales)).toBe(true);

    const closedList = await fetch(`/api/v1/sales?from=${YESTERDAY}&to=${YESTERDAY}`);
    const closedId: string = (await closedList.json()).items[0].id;
    await act(async () => {
      await expect(result.current.mutateAsync(closedId)).rejects.toMatchObject({
        code: "DAY_CLOSED",
      });
    });
    expect(error).not.toHaveBeenCalled();
  });

  it("그 밖의 오류는 오류 토스트예요", async () => {
    const error = vi.spyOn(toast, "error");
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useDeleteSale(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync("nope")).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
    expect(error).toHaveBeenCalledWith("찾을 수 없어요. 이미 삭제됐을 수 있어요");
  });
});
