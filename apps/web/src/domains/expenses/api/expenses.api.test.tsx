import { useQuery } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { addDays, todayKst } from "@/shared/lib";
import { createQueryWrapper, setupMockApi } from "@/shared/test";
import { toast } from "@/shared/ui";

import {
  expenseCategoryKeys,
  expenseCategoryQueries,
  expensesKeys,
  expensesQueries,
} from "./expenses.queries";
import { useAddExpense } from "./use-add-expense";
import { useDeleteExpense } from "./use-delete-expense";
import {
  useAddExpenseCategory,
  useDeleteExpenseCategory,
  useUpdateExpenseCategory,
} from "./use-expense-category-mutations";
import { useUpdateExpense } from "./use-update-expense";

setupMockApi();
afterEach(() => vi.restoreAllMocks());

const TODAY = todayKst();
const YESTERDAY = addDays(TODAY, -1);
const expense = { businessDate: TODAY, categoryId: "c_1", amount: 85000, memo: "원두" };

type Client = ReturnType<typeof createQueryWrapper>["client"];
function seedCaches(client: Client) {
  const keys = {
    expenses: expensesKeys.list({ from: TODAY, to: TODAY }),
    categories: expenseCategoryKeys.all,
    dashboard: ["dashboard", TODAY, { range: 7 }],
    closings: ["closings", TODAY],
    activities: ["activities", { limit: 20 }],
    sales: ["sales", { from: TODAY, to: TODAY }],
  } as const;
  for (const key of Object.values(keys)) client.setQueryData(key, { seeded: true });
  return keys;
}
const stale = (client: Client, key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated;

describe("키·쿼리", () => {
  it("키 모양은 ARCHITECTURE 5.1이에요", () => {
    expect(expensesKeys.list({ from: "2026-12-01", to: "2026-12-18", categoryId: "c_1" })).toEqual([
      "expenses",
      { from: "2026-12-01", to: "2026-12-18", categoryId: "c_1" },
    ]);
    expect(expenseCategoryKeys.all).toEqual(["expense-categories"]);
  });

  it("지출 목록과 카테고리를 읽어와요 (카테고리는 5분 staleTime)", async () => {
    expect(expenseCategoryQueries.list().staleTime).toBe(300_000);
    const { wrapper } = createQueryWrapper();
    const list = renderHook(
      () => useQuery(expensesQueries.list({ from: addDays(TODAY, -7), to: TODAY })),
      { wrapper },
    );
    await waitFor(() => expect(list.result.current.data?.items.length).toBeGreaterThan(0));
    const categories = renderHook(() => useQuery(expenseCategoryQueries.list()), { wrapper });
    await waitFor(() => expect(categories.result.current.data?.items).toHaveLength(6));
  });
});

describe("지출 mutation", () => {
  it("추가하면 expenses·closings·dashboard·activities를 무효화하고 토스트를 띄워요", async () => {
    const success = vi.spyOn(toast, "success");
    const { client, wrapper } = createQueryWrapper();
    const keys = seedCaches(client);
    const { result } = renderHook(() => useAddExpense(), { wrapper });

    await act(() => result.current.mutateAsync(expense));

    expect(success).toHaveBeenCalledWith("지출을 저장했어요");
    expect(stale(client, keys.expenses)).toBe(true);
    expect(stale(client, keys.closings)).toBe(true);
    expect(stale(client, keys.dashboard)).toBe(true);
    expect(stale(client, keys.activities)).toBe(true);
    expect(stale(client, keys.sales)).toBe(false);
    expect(stale(client, keys.categories)).toBe(false);
  });

  it("마감한 날은 DAY_CLOSED예요 (토스트 없이 마감·지출 캐시만 새로 고침)", async () => {
    const error = vi.spyOn(toast, "error");
    const { client, wrapper } = createQueryWrapper();
    const keys = seedCaches(client);
    const { result } = renderHook(() => useAddExpense(), { wrapper });
    await act(async () => {
      await expect(
        result.current.mutateAsync({ ...expense, businessDate: YESTERDAY }),
      ).rejects.toMatchObject({ code: "DAY_CLOSED" });
    });
    expect(error).not.toHaveBeenCalled();
    expect(stale(client, keys.closings)).toBe(true);
    expect(stale(client, keys.expenses)).toBe(true);
    expect(stale(client, keys.dashboard)).toBe(false);
  });

  it("수정·삭제는 같은 키를 무효화해요", async () => {
    const success = vi.spyOn(toast, "success");
    const { client, wrapper } = createQueryWrapper();
    const add = renderHook(() => useAddExpense(), { wrapper });
    const created = await act(() => add.result.current.mutateAsync(expense));
    const keys = seedCaches(client);

    const update = renderHook(() => useUpdateExpense(), { wrapper });
    await act(() =>
      update.result.current.mutateAsync({ id: created.id, input: { amount: 90000 } }),
    );
    expect(success).toHaveBeenCalledWith("지출을 수정했어요");
    expect(stale(client, keys.expenses)).toBe(true);

    seedCaches(client);
    const remove = renderHook(() => useDeleteExpense(), { wrapper });
    await act(() => remove.result.current.mutateAsync(created.id));
    expect(success).toHaveBeenCalledWith("지출을 삭제했어요");
    expect(stale(client, keys.dashboard)).toBe(true);
  });
});

describe("카테고리 mutation", () => {
  it("추가하면 expense-categories·expenses·dashboard를 무효화해요 (closings·activities는 아니에요)", async () => {
    const success = vi.spyOn(toast, "success");
    const { client, wrapper } = createQueryWrapper();
    const keys = seedCaches(client);
    const { result } = renderHook(() => useAddExpenseCategory(), { wrapper });
    await act(() => result.current.mutateAsync({ name: "포장재" }));
    expect(success).toHaveBeenCalledWith("카테고리를 추가했어요");
    expect(stale(client, keys.categories)).toBe(true);
    expect(stale(client, keys.expenses)).toBe(true);
    expect(stale(client, keys.dashboard)).toBe(true);
    expect(stale(client, keys.closings)).toBe(false);
    expect(stale(client, keys.activities)).toBe(false);
  });

  it("이름이 겹치면 CONFLICT와 name 필드 사유가 와요 (토스트 없음, 폼이 보여줘요)", async () => {
    const error = vi.spyOn(toast, "error");
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useAddExpenseCategory(), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ name: "재료비" })).rejects.toMatchObject({
        code: "CONFLICT",
        message: "이미 있는 카테고리예요",
        details: [{ path: ["name"], message: "이미 있는 카테고리예요" }],
      });
    });
    expect(error).not.toHaveBeenCalled();
  });

  it("이름 변경·삭제(보관)가 되고, 마지막 하나는 오류 토스트예요", async () => {
    const success = vi.spyOn(toast, "success");
    const error = vi.spyOn(toast, "error");
    const { wrapper } = createQueryWrapper();
    const update = renderHook(() => useUpdateExpenseCategory(), { wrapper });
    await act(() => update.result.current.mutateAsync({ id: "c_1", input: { name: "원재료" } }));
    expect(success).toHaveBeenCalledWith("카테고리 이름을 바꿨어요");

    const remove = renderHook(() => useDeleteExpenseCategory(), { wrapper });
    for (const id of ["c_1", "c_2", "c_3", "c_4", "c_5"]) {
      await act(() => remove.result.current.mutateAsync(id));
    }
    expect(success).toHaveBeenCalledWith("카테고리를 삭제했어요");
    await act(async () => {
      await expect(remove.result.current.mutateAsync("c_6")).rejects.toMatchObject({
        code: "CONFLICT",
      });
    });
    expect(error).toHaveBeenCalledWith("카테고리는 하나 이상 있어야 해요");
  });
});
