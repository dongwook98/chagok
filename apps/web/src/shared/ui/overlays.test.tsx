import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BottomSheet, ConfirmDialog, Dialog, Sheet, toast, Toaster } from ".";

function stubWide(matches: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.style.overflow = "";
});

/** 트리거 버튼 + 시트. 닫으면 포커스가 버튼으로 돌아와야 해요 */
function Harness({ onClose = () => undefined }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        열기
      </button>
      <BottomSheet
        open={open}
        title="매출 입력"
        onClose={() => {
          onClose();
          setOpen(false);
        }}
        footer={<button type="button">저장</button>}
      >
        <input aria-label="금액" />
        <button type="button">메모 추가</button>
      </BottomSheet>
    </>
  );
}

describe("BottomSheet", () => {
  it("닫혀 있으면 아무것도 그리지 않아요", () => {
    render(<Harness />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("role=dialog, aria-modal, 제목 연결을 가져요", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "열기" }));
    const dialog = screen.getByRole("dialog", { name: "매출 입력" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
  });

  it("열리면 본문의 첫 입력에 포커스가 가요 (닫기 버튼이 아니라)", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "열기" }));
    expect(screen.getByRole("textbox", { name: "금액" })).toHaveFocus();
  });

  it("Esc로 닫고 포커스를 연 버튼으로 돌려줘요", () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    const trigger = screen.getByRole("button", { name: "열기" });
    trigger.focus();
    fireEvent.click(trigger);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("딤을 누르거나 X를 누르면 닫기를 요청해요", () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "열기" }));
    fireEvent.click(screen.getByRole("button", { name: "닫기" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "열기" }));
    const dim = document.querySelector('[aria-hidden="true"].bg-text\\/40');
    expect(dim).not.toBeNull();
    if (dim) fireEvent.click(dim);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("Tab이 시트 안에서만 돌아요 (포커스 트랩)", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "열기" }));
    const dialog = screen.getByRole("dialog");
    const close = within(dialog).getByRole("button", { name: "닫기" });
    const save = within(dialog).getByRole("button", { name: "저장" });

    save.focus();
    fireEvent.keyDown(save, { key: "Tab" });
    expect(close).toHaveFocus(); // 마지막 → 처음

    fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    expect(save).toHaveFocus(); // 처음 → 마지막
  });

  it("열려 있는 동안 배경 스크롤을 잠가요", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "열기" }));
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(document.body.style.overflow).toBe("");
  });

  it("onBack이 있으면 이전 버튼이 생겨요", () => {
    const onBack = vi.fn();
    render(
      <BottomSheet open title="매출 입력" onClose={() => undefined} onBack={onBack}>
        본문
      </BottomSheet>,
    );
    fireEvent.click(screen.getByRole("button", { name: "이전" }));
    expect(onBack).toHaveBeenCalled();
  });
});

describe("Dialog · Sheet", () => {
  it("Dialog는 폭 480px 패널이에요", () => {
    render(
      <Dialog open title="지출 수정" onClose={() => undefined}>
        본문
      </Dialog>,
    );
    expect(screen.getByRole("dialog").className).toContain("max-w-120");
  });

  it("Sheet는 768 미만이면 바텀시트, 이상이면 다이얼로그예요", () => {
    stubWide(false);
    const { unmount } = render(
      <Sheet open title="제목" onClose={() => undefined}>
        본문
      </Sheet>,
    );
    expect(screen.getByRole("dialog").className).toContain("rounded-t-sheet");
    unmount();

    stubWide(true);
    render(
      <Sheet open title="제목" onClose={() => undefined}>
        본문
      </Sheet>,
    );
    expect(screen.getByRole("dialog").className).toContain("max-w-120");
  });

  it("768을 넘나들어도 안의 입력값과 포커스가 유지돼요 (패널을 다시 만들지 않아요)", () => {
    let wide = false;
    const listeners = new Set<() => void>();
    vi.stubGlobal("matchMedia", (query: string) => ({
      get matches() {
        return wide;
      },
      media: query,
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    }));
    render(
      <Sheet open title="제목" onClose={() => undefined}>
        <input aria-label="금액" />
      </Sheet>,
    );
    const input = screen.getByLabelText("금액");
    fireEvent.change(input, { target: { value: "123" } });
    input.focus();
    expect(screen.getByRole("dialog").className).toContain("rounded-t-sheet");

    act(() => {
      wide = true;
      listeners.forEach((fn) => fn());
    });
    expect(screen.getByRole("dialog").className).toContain("max-w-120");
    expect(screen.getByLabelText("금액")).toBe(input); // 같은 DOM 노드
    expect(input).toHaveValue("123");
    expect(input).toHaveFocus();
  });

  it("겹쳐 열면 Esc는 맨 위 다이얼로그만 닫아요", () => {
    const closeBottom = vi.fn();
    const closeTop = vi.fn();
    function Stack({ confirm }: { confirm: boolean }) {
      return (
        <Dialog open title="아래" onClose={closeBottom}>
          <ConfirmDialog
            open={confirm}
            title="위"
            description="설명"
            confirmLabel="닫기"
            onConfirm={() => undefined}
            onCancel={closeTop}
          />
        </Dialog>
      );
    }
    const { rerender } = render(<Stack confirm={false} />);
    rerender(<Stack confirm />); // 시트가 열린 뒤에 확인 다이얼로그가 위에 열려요
    fireEvent.keyDown(document, { key: "Escape" });
    expect(closeTop).toHaveBeenCalledTimes(1);
    expect(closeBottom).not.toHaveBeenCalled();
  });
});

describe("ConfirmDialog", () => {
  it("alertdialog이고 기본 포커스가 취소예요", () => {
    render(
      <ConfirmDialog
        open
        title="이 매출을 삭제할까요?"
        description="삭제하면 되돌릴 수 없어요"
        confirmLabel="삭제"
        onConfirm={() => undefined}
        onCancel={() => undefined}
      />,
    );
    const dialog = screen.getByRole("alertdialog", { name: "이 매출을 삭제할까요?" });
    expect(within(dialog).getByRole("button", { name: "취소" })).toHaveFocus();
    expect(within(dialog).getByText("삭제하면 되돌릴 수 없어요")).toBeInTheDocument();
  });

  it("확인·취소 콜백을 불러요, 삭제 버튼은 danger예요", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ConfirmDialog
        open
        title="삭제할까요?"
        description="설명"
        confirmLabel="삭제"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    const confirm = screen.getByRole("button", { name: "삭제" });
    expect(confirm.className).toContain("bg-danger");
    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "취소" }));
    expect(onCancel).toHaveBeenCalled();
  });

  it("cancelLabel로 취소 문구를 바꿀 수 있어요 (계속 입력)", () => {
    render(
      <ConfirmDialog
        open
        title="닫을까요?"
        description="설명"
        confirmLabel="닫기"
        cancelLabel="계속 입력"
        tone="primary"
        onConfirm={() => undefined}
        onCancel={() => undefined}
      />,
    );
    expect(screen.getByRole("button", { name: "계속 입력" })).toBeInTheDocument();
  });
});

describe("toast", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    toast.clear();
  });
  afterEach(() => {
    toast.clear();
    vi.useRealTimers();
  });

  it("성공은 role=status, 오류는 role=alert 영역에 나와요", () => {
    render(<Toaster />);
    act(() => {
      toast.success("매출을 저장했어요");
      toast.error("재고가 부족해서 줄일 수 없어요");
    });
    expect(screen.getByRole("status")).toHaveTextContent("매출을 저장했어요");
    expect(screen.getByRole("alert")).toHaveTextContent("재고가 부족해서 줄일 수 없어요");
  });

  it("알림 영역은 토스트가 없어도 항상 있어요", () => {
    render(<Toaster />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    expect(screen.getByRole("alert")).toBeEmptyDOMElement();
  });

  it("4초 뒤에 사라져요", () => {
    render(<Toaster />);
    act(() => {
      toast.success("매출을 저장했어요");
    });
    act(() => {
      vi.advanceTimersByTime(3999);
    });
    expect(screen.getByText("매출을 저장했어요")).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByText("매출을 저장했어요")).not.toBeInTheDocument();
  });

  it("같은 id는 교체하고 타이머를 다시 시작해요", () => {
    render(<Toaster />);
    act(() => {
      toast.success("우유 수량을 1L 줄였어요", { id: "stock-1" });
    });
    act(() => {
      vi.advanceTimersByTime(3000);
      toast.success("우유 수량을 2L 줄였어요", { id: "stock-1" });
    });
    expect(screen.queryByText("우유 수량을 1L 줄였어요")).not.toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByText("우유 수량을 2L 줄였어요")).toBeInTheDocument();
  });
});
