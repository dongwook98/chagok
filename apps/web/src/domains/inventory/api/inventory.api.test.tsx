import { useQuery } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { InventoryItem, InventoryItemList } from "@chagok/contracts";
import { InventoryItemListSchema } from "@chagok/contracts";

import { createQueryWrapper, setupMockApi } from "@/shared/test";
import { toast } from "@/shared/ui";

import { inventoryKeys, inventoryQueries } from "./inventory.queries";
import { useAdjustStock } from "./use-adjust-stock";
import {
  useAddInventoryItem,
  useDeleteInventoryItem,
  useUpdateInventoryItem,
} from "./use-inventory-item-mutations";

const server = setupMockApi();
afterEach(() => vi.restoreAllMocks());

type Client = ReturnType<typeof createQueryWrapper>["client"];
const stale = (client: Client, key: readonly unknown[]) => client.getQueryState(key)?.isInvalidated;

/** 시드의 우유: 2L, 최소 5L (재고 부족) */
async function loadList(client: Client, wrapper: ReturnType<typeof createQueryWrapper>["wrapper"]) {
  const list = renderHook(() => useQuery(inventoryQueries.list()), { wrapper });
  await waitFor(() => expect(list.result.current.data?.items.length).toBeGreaterThan(0));
  const milk = list.result.current.data?.items.find((item) => item.name === "우유");
  if (!milk) throw new Error("시드에 우유가 없어요");
  expect(client.getQueryData<InventoryItemList>(inventoryKeys.list())).toBeDefined();
  return { list, milk };
}

/** 응답을 우리가 풀어줄 때까지 붙잡는 게이트 */
function gate() {
  let release: () => void = () => undefined;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { wait, release };
}

describe("inventoryKeys · inventoryQueries", () => {
  it("키는 ['inventory-items', { lowStock }]이고 all이 prefix예요", () => {
    expect(inventoryKeys.list({ lowStock: true })).toEqual(["inventory-items", { lowStock: true }]);
    expect(inventoryKeys.list().slice(0, 1)).toEqual(inventoryKeys.all);
  });

  it("lowStock 필터를 서버에 보내요", async () => {
    const { wrapper } = createQueryWrapper();
    const low = renderHook(() => useQuery(inventoryQueries.list({ lowStock: true })), { wrapper });
    await waitFor(() => expect(low.result.current.data?.items.length).toBeGreaterThan(0));
    expect(low.result.current.data?.items.every((item) => item.isLow)).toBe(true);
  });
});

describe("useAdjustStock (낙관적 업데이트)", () => {
  it("응답 전에 캐시를 바꾸고, 성공하면 서버 값으로 맞추며 토스트를 띄워요", async () => {
    const success = vi.spyOn(toast, "success");
    const { client, wrapper } = createQueryWrapper();
    const { milk } = await loadList(client, wrapper);
    const invalidate = vi.spyOn(client, "invalidateQueries");
    client.setQueryData(["dashboard", "2026-12-18", { range: 7 }], { seeded: true });
    client.setQueryData(["activities", { limit: 20 }], { seeded: true });

    const hold = gate();
    server.use(
      http.post("*/api/v1/inventory-items/:id/adjustments", async ({ request }) => {
        await hold.wait;
        const next: InventoryItem = {
          ...milk,
          quantity: 4,
          isLow: true,
          updatedAt: "2026-12-18T06:00:00.000Z",
        };
        expect((await request.json()) as unknown).toEqual({ delta: 2 });
        return HttpResponse.json(next, { status: 201 });
      }),
    );

    const { result } = renderHook(() => useAdjustStock(milk.id), { wrapper });
    act(() => result.current.mutate({ delta: 2 }));

    // 서버가 아직 응답하지 않았는데 이미 4L로 보여요
    await waitFor(() =>
      expect(
        client
          .getQueryData<InventoryItemList>(inventoryKeys.list())
          ?.items.find((i) => i.id === milk.id)?.quantity,
      ).toBe(4),
    );
    expect(result.current.isPending).toBe(true);

    hold.release();
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(success).toHaveBeenCalledWith("우유 수량을 2L 늘렸어요", { id: `stock-${milk.id}` });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: inventoryKeys.all });
    expect(stale(client, ["dashboard", "2026-12-18", { range: 7 }])).toBe(true);
    expect(stale(client, ["activities", { limit: 20 }])).toBe(true);
  });

  it("실패하면 이전 값으로 롤백하고 오류 토스트를 띄워요 (INSUFFICIENT_STOCK)", async () => {
    const error = vi.spyOn(toast, "error");
    const { client, wrapper } = createQueryWrapper();
    const { milk } = await loadList(client, wrapper);
    const invalidate = vi.spyOn(client, "invalidateQueries");

    const hold = gate();
    server.use(
      http.post("*/api/v1/inventory-items/:id/adjustments", async () => {
        await hold.wait;
        return HttpResponse.json(
          { error: { code: "INSUFFICIENT_STOCK", message: "재고가 부족해서 줄일 수 없어요" } },
          { status: 409 },
        );
      }),
    );

    const { result } = renderHook(() => useAdjustStock(milk.id), { wrapper });
    act(() => result.current.mutate({ delta: -1 }));
    const quantity = () =>
      client
        .getQueryData<InventoryItemList>(inventoryKeys.list())
        ?.items.find((i) => i.id === milk.id)?.quantity;
    await waitFor(() => expect(quantity()).toBe(milk.quantity - 1));

    hold.release();
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(quantity()).toBe(milk.quantity); // 롤백
    expect(error).toHaveBeenCalledWith("재고가 부족해서 줄일 수 없어요");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: inventoryKeys.all }); // 실패해도 서버 값으로 다시 맞춰요
  });

  it("빠른 연속 탭 중 첫 탭이 실패해도 뒤 탭의 낙관적 값은 남고, 무효화는 마지막에 한 번만 해요", async () => {
    const { client, wrapper } = createQueryWrapper();
    const { milk } = await loadList(client, wrapper);
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const hold = gate();
    let call = 0;
    server.use(
      http.post("*/api/v1/inventory-items/:id/adjustments", async () => {
        call += 1;
        if (call === 1) {
          await hold.wait;
          return HttpResponse.json(
            { error: { code: "INSUFFICIENT_STOCK", message: "재고가 부족해서 줄일 수 없어요" } },
            { status: 409 },
          );
        }
        return HttpResponse.json({ ...milk, quantity: milk.quantity + call - 1 }, { status: 201 });
      }),
    );
    const quantity = () =>
      client
        .getQueryData<InventoryItemList>(inventoryKeys.list())
        ?.items.find((i) => i.id === milk.id)?.quantity;
    const inventoryInvalidations = () =>
      invalidate.mock.calls.filter(([filters]) => filters?.queryKey === inventoryKeys.all).length;

    const { result } = renderHook(() => useAdjustStock(milk.id), { wrapper });
    act(() => {
      result.current.mutate({ delta: -1 });
      result.current.mutate({ delta: 1 });
      result.current.mutate({ delta: 1 });
    });
    await waitFor(() => expect(quantity()).toBe(milk.quantity + 1)); // -1 +1 +1 모두 낙관적으로 반영
    hold.release();
    await waitFor(() => expect(inventoryInvalidations()).toBe(1));
    expect(call).toBe(3);
    expect(inventoryInvalidations()).toBe(1); // 중간(첫 탭 실패·둘째 탭 성공)에는 무효화하지 않았어요
  });

  it("같은 품목의 연속 조정은 순서대로 보내요 (scope)", async () => {
    const { client, wrapper } = createQueryWrapper();
    const { milk } = await loadList(client, wrapper);
    const events: string[] = [];
    const hold = gate();
    let call = 0;
    server.use(
      http.post("*/api/v1/inventory-items/:id/adjustments", async () => {
        call += 1;
        const n = call;
        events.push(`start ${n}`);
        if (n === 1) await hold.wait;
        events.push(`end ${n}`);
        return HttpResponse.json({ ...milk, quantity: milk.quantity + n }, { status: 201 });
      }),
    );

    const { result } = renderHook(() => useAdjustStock(milk.id), { wrapper });
    act(() => {
      result.current.mutate({ delta: 1 });
      result.current.mutate({ delta: 1 });
    });
    await waitFor(() => expect(events).toEqual(["start 1"]));
    hold.release();
    await waitFor(() => expect(events).toEqual(["start 1", "end 1", "start 2", "end 2"]));
  });

  it("0 미만으로 줄이는 요청은 낙관적으로 반영하지 않고 서버가 거절해요 (실제 목업)", async () => {
    const error = vi.spyOn(toast, "error");
    const { client, wrapper } = createQueryWrapper();
    const { milk } = await loadList(client, wrapper);
    const { result } = renderHook(() => useAdjustStock(milk.id), { wrapper });
    await act(async () => {
      await expect(result.current.mutateAsync({ delta: -100 })).rejects.toMatchObject({
        code: "INSUFFICIENT_STOCK",
      });
    });
    await waitFor(() =>
      expect(
        client
          .getQueryData<InventoryItemList>(inventoryKeys.list())
          ?.items.find((i) => i.id === milk.id)?.quantity,
      ).toBe(milk.quantity),
    );
    expect(error).toHaveBeenCalledWith("재고가 부족해서 줄일 수 없어요");
  });

  it("성공하면 서버 DB도 실제로 바뀌어요 (목업 end-to-end)", async () => {
    const { client, wrapper } = createQueryWrapper();
    const { milk } = await loadList(client, wrapper);
    const { result } = renderHook(() => useAdjustStock(milk.id), { wrapper });
    await act(() => result.current.mutateAsync({ delta: 3 }));
    const fresh = InventoryItemListSchema.parse(
      await (await fetch("/api/v1/inventory-items")).json(),
    );
    expect(fresh.items.find((i) => i.id === milk.id)?.quantity).toBe(milk.quantity + 3);
  });
});

describe("품목 mutation", () => {
  it("추가·수정·삭제가 inventory-items·dashboard·activities를 무효화해요", async () => {
    const success = vi.spyOn(toast, "success");
    const { client, wrapper } = createQueryWrapper();
    const seed = () => {
      client.setQueryData(inventoryKeys.list(), { items: [] });
      client.setQueryData(["dashboard", "2026-12-18", { range: 7 }], { seeded: true });
      client.setQueryData(["activities", { limit: 20 }], { seeded: true });
      client.setQueryData(["closings", "2026-12-18"], { seeded: true });
    };
    seed();

    const add = renderHook(() => useAddInventoryItem(), { wrapper });
    const created = await act(() =>
      add.result.current.mutateAsync({ name: "두유", unit: "L", quantity: 3, minQuantity: 5 }),
    );
    expect(created).toMatchObject({ name: "두유", isLow: true });
    expect(success).toHaveBeenCalledWith("품목을 추가했어요");
    expect(stale(client, inventoryKeys.list())).toBe(true);
    expect(stale(client, ["dashboard", "2026-12-18", { range: 7 }])).toBe(true);
    expect(stale(client, ["activities", { limit: 20 }])).toBe(true);
    expect(stale(client, ["closings", "2026-12-18"])).toBe(false);

    seed();
    const update = renderHook(() => useUpdateInventoryItem(), { wrapper });
    await act(() =>
      update.result.current.mutateAsync({ id: created.id, input: { name: "귀리 우유" } }),
    );
    expect(success).toHaveBeenCalledWith("품목을 수정했어요");
    expect(stale(client, inventoryKeys.list())).toBe(true);

    seed();
    const remove = renderHook(() => useDeleteInventoryItem(), { wrapper });
    await act(() => remove.result.current.mutateAsync(created.id));
    expect(success).toHaveBeenCalledWith("품목을 삭제했어요");
    expect(stale(client, inventoryKeys.list())).toBe(true);
  });

  it("추가 검증 오류는 ApiError로 와요 (폼이 보여줘요)", async () => {
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useAddInventoryItem(), { wrapper });
    await act(async () => {
      await expect(
        result.current.mutateAsync({ name: "", unit: "L", quantity: 1, minQuantity: 1 }),
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    });
  });
});
