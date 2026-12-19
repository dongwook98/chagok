import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { EMPTY, STOCK, VAL } from "@/shared/config";
import { getDb, setMockScenario } from "@/shared/mocks";
import { createQueryWrapper, setupMockApi } from "@/shared/test";

import { AdjustStockForm } from "./AdjustStockForm";

const server = setupMockApi();

function renderForm(props: { itemId?: string } = {}) {
  const onDone = vi.fn();
  const onCancel = vi.fn();
  const onDirtyChange = vi.fn();
  const { wrapper: Wrapper } = createQueryWrapper();
  render(
    <Wrapper>
      <AdjustStockForm
        itemId={props.itemId}
        onDone={onDone}
        onCancel={onCancel}
        onDirtyChange={onDirtyChange}
      />
    </Wrapper>,
  );
  return { onDone, onCancel, onDirtyChange };
}

/** 화면 키패드로 입력해요 (jsdom은 모바일 폭이라 키패드 모드예요) */
function press(keys: string) {
  for (const key of keys) {
    fireEvent.click(screen.getByRole("button", { name: key === "." ? "소수점" : key }));
  }
}

const milkId = () => {
  const milk = getDb().inventoryItems.find((item) => item.name === "우유");
  if (!milk) throw new Error("시드에 우유가 없어요");
  return milk.id;
};

describe("AdjustStockForm", () => {
  it("품목을 검색해 고르면 dirty가 되고 현재 수량을 보여줘요", async () => {
    const { onDirtyChange } = renderForm();
    fireEvent.change(await screen.findByLabelText(STOCK.picker.label), {
      target: { value: "우" },
    });
    expect(screen.queryByRole("button", { name: /버터/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /우유/ }));
    expect(await screen.findByText(STOCK.current("2L"))).toBeInTheDocument();
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    fireEvent.click(screen.getByRole("button", { name: STOCK.picker.change }));
    expect(await screen.findByLabelText(STOCK.picker.label)).toBeInTheDocument();
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
  });

  it("검색 결과가 없으면 알려줘요", async () => {
    renderForm();
    fireEvent.change(await screen.findByLabelText(STOCK.picker.label), {
      target: { value: "없는품목" },
    });
    expect(screen.getByText(STOCK.picker.noMatch)).toBeInTheDocument();
  });

  it("늘리기 1.5를 넣으면 조정 후 수량을 보여주고 저장하면 onDone을 불러요", async () => {
    const { onDone, onDirtyChange } = renderForm({ itemId: milkId() });
    await screen.findByText(STOCK.current("2L"));
    press("1.5");
    expect(screen.getByLabelText(STOCK.quantityLabel)).toHaveValue("1.5");
    expect(screen.getByText(STOCK.after("3.5L"))).toBeInTheDocument();
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
    expect(getDb().inventoryItems.find((item) => item.name === "우유")?.quantity).toBe(3.5);
  });

  it("현재 수량보다 많이 줄이면 바로 알려주고 저장을 막아요", async () => {
    renderForm({ itemId: milkId() });
    await screen.findByText(STOCK.current("2L"));
    fireEvent.click(screen.getByRole("radio", { name: STOCK.direction.decrease }));
    press("3");
    expect(screen.getByText(VAL.delta.insufficient)).toBeInTheDocument();
    expect(screen.getByLabelText(STOCK.quantityLabel)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "저장" })).toBeDisabled();
  });

  it("수량이 비어 있으면 저장할 수 없고, 소수 셋째 자리는 입력되지 않아요", async () => {
    renderForm({ itemId: milkId() });
    await screen.findByText(STOCK.current("2L"));
    expect(screen.getByRole("button", { name: "저장" })).toBeDisabled();
    press("1.255");
    expect(screen.getByLabelText(STOCK.quantityLabel)).toHaveValue("1.25");
  });

  it("서버가 INSUFFICIENT_STOCK을 돌려주면 시트 안에 알리고 값을 남겨요", async () => {
    server.use(
      http.post("*/api/v1/inventory-items/:id/adjustments", () =>
        HttpResponse.json(
          { error: { code: "INSUFFICIENT_STOCK", message: "재고가 부족해서 줄일 수 없어요" } },
          { status: 409 },
        ),
      ),
    );
    const { onDone } = renderForm({ itemId: milkId() });
    await screen.findByText(STOCK.current("2L"));
    fireEvent.click(screen.getByRole("radio", { name: STOCK.direction.decrease }));
    press("1");
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(VAL.delta.insufficient);
    expect(screen.getByLabelText(STOCK.quantityLabel)).toHaveValue("1");
    expect(screen.getByText(STOCK.current("2L"))).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("등록한 품목이 없으면 안내하고 재고 화면으로 보내요", async () => {
    setMockScenario("empty");
    const { onCancel } = renderForm();
    expect(await screen.findByText(EMPTY.stockPicker.title)).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "품목 추가" });
    expect(link).toHaveAttribute("href", "/inventory");
    fireEvent.click(link);
    expect(onCancel).toHaveBeenCalled();
  });
});
