import { beforeEach, describe, expect, it } from "vitest";

import { useQuickEntryStore } from "./quick-entry.store";

beforeEach(() => useQuickEntryStore.getState().close());

describe("useQuickEntryStore", () => {
  it("종류 없이 열면 선택 단계부터예요", () => {
    useQuickEntryStore.getState().open();
    expect(useQuickEntryStore.getState()).toMatchObject({ isOpen: true, kind: null });
  });
  it("종류를 주고 열고, 닫으면 초기화돼요", () => {
    useQuickEntryStore.getState().open("sale");
    expect(useQuickEntryStore.getState()).toMatchObject({ isOpen: true, kind: "sale" });
    useQuickEntryStore.getState().close();
    expect(useQuickEntryStore.getState()).toMatchObject({ isOpen: false, kind: null });
  });
});
