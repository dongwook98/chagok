import { beforeEach, describe, expect, it } from "vitest";

import { useQuickEntryStore } from "./quick-entry.store";

beforeEach(() => {
  useQuickEntryStore.getState().close();
  useQuickEntryStore.setState({ lastExpenseCategoryId: null });
});

describe("useQuickEntryStore", () => {
  it("종류 없이 열면 1단계(종류 선택)부터이고 이전으로 돌아갈 수 있어요", () => {
    useQuickEntryStore.getState().open();
    expect(useQuickEntryStore.getState()).toMatchObject({
      isOpen: true,
      type: null,
      date: null,
      itemId: null,
      canGoBack: true,
    });
  });

  it("종류를 주고 열면 그 폼으로 바로 가고 돌아갈 곳이 없어요", () => {
    useQuickEntryStore.getState().open("sale", { date: "2026-12-17" });
    expect(useQuickEntryStore.getState()).toMatchObject({
      isOpen: true,
      type: "sale",
      date: "2026-12-17",
      canGoBack: false,
    });
  });

  it("재고 행에서 열면 품목이 정해져 있어요", () => {
    useQuickEntryStore.getState().open("stock", { itemId: "i_1" });
    expect(useQuickEntryStore.getState()).toMatchObject({ type: "stock", itemId: "i_1" });
  });

  it("1단계에서 종류를 고르고, 이전으로 돌아가요", () => {
    const store = useQuickEntryStore.getState();
    store.open();
    store.selectType("expense");
    expect(useQuickEntryStore.getState().type).toBe("expense");
    useQuickEntryStore.getState().back();
    expect(useQuickEntryStore.getState()).toMatchObject({ isOpen: true, type: null });
  });

  it("닫으면 시트 상태는 초기화되지만 마지막 지출 카테고리는 남아요", () => {
    const store = useQuickEntryStore.getState();
    store.open("expense", { date: "2026-12-17" });
    store.setLastExpenseCategoryId("c_2");
    store.close();
    expect(useQuickEntryStore.getState()).toMatchObject({
      isOpen: false,
      type: null,
      date: null,
      itemId: null,
      lastExpenseCategoryId: "c_2",
    });
  });
});
