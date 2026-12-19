import { useQuery } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createQueryWrapper, setupMockApi } from "@/shared/test";
import { toast } from "@/shared/ui";

import { storeKeys, storeQueries } from "./store.queries";
import { useReorderExpenseCategories } from "./use-reorder-expense-categories";
import { useUpdateStore } from "./use-update-store";

setupMockApi();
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

describe("useReorderExpenseCategories", () => {
  it("이웃한 두 카테고리의 sortOrder를 맞바꾸고 토스트 없이 카테고리 키를 무효화해요", async () => {
    const success = vi.spyOn(toast, "success");
    const { client, wrapper } = createQueryWrapper();
    client.setQueryData(["expense-categories"], { seeded: true });
    const { result } = renderHook(() => useReorderExpenseCategories(), { wrapper });
    await act(() =>
      result.current.mutateAsync({
        first: { id: "c_1", name: "재료비", sortOrder: 0, isDefault: true },
        second: { id: "c_2", name: "인건비", sortOrder: 1, isDefault: true },
      }),
    );
    expect(success).not.toHaveBeenCalled();
    expect(stale(client, ["expense-categories"])).toBe(true);

    const list = await fetch("http://localhost:4000/api/v1/expense-categories").then((r) =>
      r.json(),
    );
    expect(list.items.slice(0, 2).map((c: { id: string }) => c.id)).toEqual(["c_2", "c_1"]);
  });
});
