import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useQuickEntryStore } from "../model/quick-entry.store";
import { QuickEntrySheet } from "./QuickEntrySheet";

// 매출 슬롯만 "입력값이 있는 폼"으로 바꿔 닫기 확인을 시험해요. 나머지는 실제 스텁이에요.
vi.mock("@/domains/sales", () => ({
  AddSaleForm: ({
    onDone,
    onDirtyChange,
  }: {
    onDone: () => void;
    onDirtyChange?: (dirty: boolean) => void;
  }) => (
    <div>
      <button type="button" onClick={() => onDirtyChange?.(true)}>
        입력하기 흉내
      </button>
      <button type="button" onClick={onDone}>
        저장 흉내
      </button>
    </div>
  ),
}));

// 재고 슬롯은 실제 폼(쿼리 사용)이라 쉘 테스트에서는 자리표시로 바꿔요. 폼은 AdjustStockForm.test가 맡아요.
vi.mock("@/domains/inventory", () => ({
  AdjustStockForm: () => <div>재고 조정 폼</div>,
}));

// 지출 슬롯은 쉘과의 계약(props)만 시험해요. 실제 폼은 expenses 도메인 테스트가 맡아요.
vi.mock("@/domains/expenses", () => ({
  AddExpenseForm: ({
    defaultCategoryId,
    onDone,
  }: {
    defaultCategoryId: string | null;
    onDone: (saved: { categoryId: string }) => void;
  }) => (
    <div>
      <p>지출 폼 (기본 {defaultCategoryId ?? "없음"})</p>
      <button type="button" onClick={() => onDone({ categoryId: "c_3" })}>
        지출 저장 흉내
      </button>
    </div>
  ),
}));

const pathname = vi.hoisted(() => ({ current: "/expenses" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

const open = (...args: Parameters<ReturnType<typeof useQuickEntryStore.getState>["open"]>) =>
  act(() => useQuickEntryStore.getState().open(...args));

beforeEach(() => {
  pathname.current = "/expenses";
  useQuickEntryStore.getState().close();
});
afterEach(() => {
  document.body.style.overflow = "";
});

describe("QuickEntrySheet", () => {
  it("닫혀 있으면 아무것도 그리지 않아요", () => {
    render(<QuickEntrySheet />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("종류 없이 열면 1단계에서 세 가지를 보여주고, 고르면 2단계로 가요", () => {
    render(<QuickEntrySheet />);
    open();
    expect(screen.getByRole("dialog", { name: "입력하기" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /매출 입력/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /지출 입력/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /재고 조정/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "이전" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /지출 입력/ }));
    expect(screen.getByRole("dialog", { name: "지출 입력" })).toBeInTheDocument();
    expect(screen.getByText("지출 폼 (기본 없음)")).toBeInTheDocument();
  });

  it("지출을 저장하면 마지막 카테고리를 기억해서 다음 지출 폼의 기본값으로 넘겨요", () => {
    render(<QuickEntrySheet />);
    open("expense");
    fireEvent.click(screen.getByRole("button", { name: "지출 저장 흉내" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    open("expense");
    expect(screen.getByText("지출 폼 (기본 c_3)")).toBeInTheDocument();
  });

  it("폼 안 링크로 다른 화면에 가면 시트가 닫혀요", () => {
    const { rerender } = render(<QuickEntrySheet />);
    open("expense");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    pathname.current = "/closing";
    rerender(<QuickEntrySheet />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("2단계의 이전 버튼은 1단계로 돌아가요", () => {
    render(<QuickEntrySheet />);
    open();
    fireEvent.click(screen.getByRole("button", { name: /재고 조정/ }));
    fireEvent.click(screen.getByRole("button", { name: "이전" }));
    expect(screen.getByRole("dialog", { name: "입력하기" })).toBeInTheDocument();
  });

  it("종류를 정해서 열면 바로 폼이고 이전 버튼이 없어요", () => {
    render(<QuickEntrySheet />);
    open("expense");
    expect(screen.getByRole("dialog", { name: "지출 입력" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "이전" })).not.toBeInTheDocument();
  });

  it("Esc와 닫기 버튼으로 닫히고 포커스가 트리거로 돌아가요", () => {
    render(
      <>
        <button type="button">트리거</button>
        <QuickEntrySheet />
      </>,
    );
    const trigger = screen.getByRole("button", { name: "트리거" });
    trigger.focus();
    open();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(useQuickEntryStore.getState().isOpen).toBe(false);
    expect(trigger).toHaveFocus();
  });

  it("입력한 내용이 있으면 닫기 전에 확인하고, 계속 입력하면 그대로 남아요", () => {
    render(<QuickEntrySheet />);
    open("sale");
    fireEvent.click(screen.getByRole("button", { name: "입력하기 흉내" }));
    fireEvent.click(screen.getByRole("button", { name: "닫기" }));
    expect(screen.getByRole("alertdialog", { name: "입력한 내용을 닫을까요?" })).toBeVisible();
    expect(useQuickEntryStore.getState().isOpen).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "계속 입력" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(useQuickEntryStore.getState().isOpen).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "닫기" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "닫기" }));
    expect(useQuickEntryStore.getState().isOpen).toBe(false);
  });

  it("저장이 끝나면(onDone) 시트가 닫혀요", () => {
    render(<QuickEntrySheet />);
    open("sale");
    fireEvent.click(screen.getByRole("button", { name: "저장 흉내" }));
    expect(useQuickEntryStore.getState().isOpen).toBe(false);
  });
});
