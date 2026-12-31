import { useQuery } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createQueryWrapper, setupMockApi } from "@/shared/test";
import { toast } from "@/shared/ui";

import { fixedCostKeys, fixedCostQueries } from "./fixed-costs.queries";
import { storeKeys, storeQueries } from "./store.queries";
import {
  useAddFixedCost,
  useDeleteFixedCost,
  useUpdateFixedCost,
} from "./use-fixed-cost-mutations";
import { useReorderExpenseCategories } from "./use-reorder-expense-categories";
import { useSetCategoryVatDeductible } from "./use-set-category-vat-deductible";
import { useUpdateStore } from "./use-update-store";

const server = setupMockApi();
afterEach(() => vi.restoreAllMocks());

const stale = (client: ReturnType<typeof createQueryWrapper>["client"], key: readonly unknown[]) =>
  client.getQueryState(key)?.isInvalidated;

describe("storeQueries", () => {
  it("키는 ['store']이고 5분 staleTime이에요", () => {
    expect(storeKeys.all).toEqual(["store"]);
    expect(storeQueries.detail().queryKey).toEqual(["store"]);
    expect(storeQueries.detail().staleTime).toBe(300_000);
  });

  it("매장 정보를 읽어와요", async () => {
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useQuery(storeQueries.detail()), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({
      name: expect.any(String),
      defaultStartingCash: 50000,
    });
  });
});

describe("useUpdateStore", () => {
  it("저장하면 토스트를 띄우고 store 캐시를 바로 바꾸며 store·closings를 무효화해요", async () => {
    const success = vi.spyOn(toast, "success");
    const { client, wrapper } = createQueryWrapper();
    client.setQueryData(["closings", "2026-12-18"], { seeded: true });
    client.setQueryData(["dashboard", "2026-12-18"], { seeded: true });
    client.setQueryData(["auth", "me"], { seeded: true });
    const { result } = renderHook(() => useUpdateStore(), { wrapper });
    await act(() => result.current.mutateAsync({ name: "새 이름", defaultStartingCash: 70000 }));
    expect(success).toHaveBeenCalledWith("매장 정보를 저장했어요");
    expect(client.getQueryData(storeKeys.all)).toMatchObject({
      name: "새 이름",
      defaultStartingCash: 70000,
    });
    expect(stale(client, storeKeys.all)).toBe(true);
    expect(stale(client, ["closings", "2026-12-18"])).toBe(true);
    expect(stale(client, ["dashboard", "2026-12-18"])).toBe(false);
    expect(stale(client, ["auth", "me"])).toBe(true);
  });

  it("잘못된 값은 VALIDATION_ERROR로 거절돼요 (토스트 없음)", async () => {
    const success = vi.spyOn(toast, "success");
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useUpdateStore(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ name: "" })).rejects.toMatchObject({
        code: "VALIDATION_ERROR",
      });
    });
    expect(success).not.toHaveBeenCalled();
  });
});

describe("useSetCategoryVatDeductible", () => {
  async function listItems() {
    const list = await fetch("http://localhost:4000/api/v1/expense-categories").then((r) =>
      r.json(),
    );
    return list.items as Array<{ id: string; vatDeductible: boolean }>;
  }

  it("vatDeductible만 PATCH하고 성공 토스트 없이 카테고리 키를 무효화해요", async () => {
    const success = vi.spyOn(toast, "success");
    const { client, wrapper } = createQueryWrapper();
    client.setQueryData(["expense-categories"], { seeded: true });
    const before = (await listItems()).find((c) => c.id === "c_1");
    expect(before?.vatDeductible).toBe(true);
    const { result } = renderHook(() => useSetCategoryVatDeductible("c_1"), { wrapper });
    act(() => result.current.mutate(false));
    await waitFor(() => expect(stale(client, ["expense-categories"])).toBe(true));
    await waitFor(() => expect(result.current.pendingValue).toBeUndefined());
    expect(success).not.toHaveBeenCalled();
    expect(stale(client, ["expense-categories"])).toBe(true);
    expect((await listItems()).find((c) => c.id === "c_1")?.vatDeductible).toBe(false);
  });

  it("실패하면 에러 토스트를 띄우고 그래도 카테고리 키를 무효화해요", async () => {
    const error = vi.spyOn(toast, "error");
    const { client, wrapper } = createQueryWrapper();
    client.setQueryData(["expense-categories"], { seeded: true });
    const { result } = renderHook(() => useSetCategoryVatDeductible("c_missing"), { wrapper });
    act(() => result.current.mutate(true));
    await waitFor(() => expect(error).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(result.current.pendingValue).toBeUndefined());
    expect(stale(client, ["expense-categories"])).toBe(true);
  });
});

describe("useReorderExpenseCategories", () => {
  const cat = (id: string, sortOrder: number) => ({
    id,
    name: id,
    sortOrder,
    isDefault: true,
    vatDeductible: false,
  });

  it("새 순서에서 sortOrder가 달라진 카테고리만 index로 PATCH하고 토스트 없이 무효화해요", async () => {
    const success = vi.spyOn(toast, "success");
    const { client, wrapper } = createQueryWrapper();
    client.setQueryData(["expense-categories"], { seeded: true });
    const { result } = renderHook(() => useReorderExpenseCategories(), { wrapper });
    await act(() =>
      result.current.mutateAsync({
        categories: [cat("c_1", 0), cat("c_2", 1), cat("c_3", 2)],
        index: 0,
        direction: "down",
      }),
    );
    expect(success).not.toHaveBeenCalled();
    expect(stale(client, ["expense-categories"])).toBe(true);

    const list = await fetch("http://localhost:4000/api/v1/expense-categories").then((r) =>
      r.json(),
    );
    expect(list.items.slice(0, 3).map((c: { id: string }) => c.id)).toEqual(["c_2", "c_1", "c_3"]);
  });

  it("sortOrder가 겹쳐 있어도 새 위치 index로 정리해요 (PATCH 대상은 달라진 것만)", async () => {
    const patched: Array<{ id: string; sortOrder: number }> = [];
    server.events.on("request:start", async ({ request }) => {
      if (request.method !== "PATCH") return;
      const body = (await request.clone().json()) as { sortOrder: number };
      patched.push({ id: new URL(request.url).pathname.split("/").pop() ?? "", ...body });
    });
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useReorderExpenseCategories(), { wrapper });
    await act(() =>
      result.current.mutateAsync({
        categories: [cat("c_1", 0), cat("c_2", 0), cat("c_3", 2)],
        index: 2,
        direction: "up",
      }),
    );
    // 새 순서: c_1(0) c_3(1) c_2(2) → c_1은 그대로, c_3·c_2만 PATCH
    expect(patched).toEqual([
      { id: "c_3", sortOrder: 1 },
      { id: "c_2", sortOrder: 2 },
    ]);
  });

  it("실패하면 에러 토스트를 띄우고 그래도 카테고리 키를 무효화해요", async () => {
    const error = vi.spyOn(toast, "error");
    const { client, wrapper } = createQueryWrapper();
    client.setQueryData(["expense-categories"], { seeded: true });
    const { result } = renderHook(() => useReorderExpenseCategories(), { wrapper });
    await act(async () => {
      await expect(
        result.current.mutateAsync({
          categories: [cat("c_missing", 0), cat("c_2", 1)],
          index: 0,
          direction: "down",
        }),
      ).rejects.toBeDefined();
    });
    expect(error).toHaveBeenCalledTimes(1);
    expect(stale(client, ["expense-categories"])).toBe(true);
  });
});

describe("월 고정비 쿼리·mutation", () => {
  it("키는 [fixed-costs]이고 5분 staleTime이에요", () => {
    expect(fixedCostKeys.all).toEqual(["fixed-costs"]);
    expect(fixedCostQueries.list().queryKey).toEqual(["fixed-costs"]);
    expect(fixedCostQueries.list().staleTime).toBe(300_000);
  });

  it("추가·수정·삭제는 토스트를 띄우고 fixed-costs만 무효화해요", async () => {
    const success = vi.spyOn(toast, "success");
    const { client, wrapper } = createQueryWrapper();
    for (const key of [fixedCostKeys.all, ["expenses", "x"], ["dashboard", "x"], storeKeys.all]) {
      client.setQueryData(key, { seeded: true });
    }
    const add = renderHook(() => useAddFixedCost(), { wrapper });
    const created = await act(() => add.result.current.mutateAsync({ name: "청소", amount: 5000 }));
    expect(created).toMatchObject({ name: "청소", amount: 5000 });
    expect(success).toHaveBeenLastCalledWith("고정비를 추가했어요");

    const update = renderHook(() => useUpdateFixedCost(), { wrapper });
    await act(() => update.result.current.mutateAsync({ id: created.id, input: { amount: 6000 } }));
    expect(success).toHaveBeenLastCalledWith("고정비를 수정했어요");

    client.setQueryData(fixedCostKeys.all, { seeded: true });
    const remove = renderHook(() => useDeleteFixedCost(), { wrapper });
    await act(() => remove.result.current.mutateAsync(created.id));
    expect(success).toHaveBeenLastCalledWith("고정비를 삭제했어요");
    expect(stale(client, fixedCostKeys.all)).toBe(true);
    expect(stale(client, ["expenses", "x"])).toBe(false);
    expect(stale(client, ["dashboard", "x"])).toBe(false);
    expect(stale(client, storeKeys.all)).toBe(false);
  });

  it("없는 id 삭제는 오류 토스트를 띄우고 목록은 그래도 무효화해요", async () => {
    const error = vi.spyOn(toast, "error");
    const { client, wrapper } = createQueryWrapper();
    client.setQueryData(fixedCostKeys.all, { seeded: true });
    const remove = renderHook(() => useDeleteFixedCost(), { wrapper });
    await act(async () => {
      await expect(remove.result.current.mutateAsync("nope")).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });
    expect(error).toHaveBeenCalled();
    expect(stale(client, fixedCostKeys.all)).toBe(true);
  });
});
