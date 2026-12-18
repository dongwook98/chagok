import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";

import { addDays, todayKst } from "@/shared/lib";
import { getDb } from "@/shared/mocks";
import { createQueryWrapper, setupMockApi } from "@/shared/test";
import { toast } from "@/shared/ui";

import { AddExpenseForm } from "./AddExpenseForm";

const server = setupMockApi();
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const TODAY = todayKst();
const YESTERDAY = addDays(TODAY, -1);

function renderForm(props: Partial<Parameters<typeof AddExpenseForm>[0]> = {}) {
  const onDone = vi.fn();
  const onDirtyChange = vi.fn();
  const { wrapper: Wrapper } = createQueryWrapper();
  render(
    <Wrapper>
      <AddExpenseForm
        date={TODAY}
        defaultCategoryId={null}
        onDone={onDone}
        onDirtyChange={onDirtyChange}
        {...props}
      />
    </Wrapper>,
  );
  return { onDone, onDirtyChange };
}

const keypad = () => screen.getByRole("group", { name: "숫자 키패드" });
const press = (...keys: string[]) => {
  for (const key of keys) fireEvent.click(within(keypad()).getByRole("button", { name: key }));
};
const categoryGroup = () => screen.findByRole("radiogroup", { name: "카테고리" });

describe("AddExpenseForm (모바일)", () => {
  it("마지막 사용 카테고리를 고른 채로 시작하고, 없으면 첫 카테고리예요", async () => {
    renderForm({ defaultCategoryId: "c_2" });
    const group = await categoryGroup();
    expect(within(group).getByRole("radio", { checked: true })).toHaveTextContent("인건비");
  });

  it("보관돼서 목록에 없는 카테고리면 첫 카테고리예요", async () => {
    renderForm({ defaultCategoryId: "c_999" });
    const group = await categoryGroup();
    expect(within(group).getByRole("radio", { checked: true })).toHaveTextContent("재료비");
  });

  it("키패드로 금액을 넣고 저장하면 onDone에 카테고리를 알려줘요", async () => {
    const success = vi.spyOn(toast, "success");
    const { onDone, onDirtyChange } = renderForm({ defaultCategoryId: "c_2" });
    await categoryGroup();
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
    press("1", "2", "0 두 개", "0");
    expect(screen.getByLabelText("금액")).toHaveValue("12,000");
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);

    fireEvent.click(screen.getByRole("button", { name: "메모 추가" }));
    fireEvent.change(screen.getByLabelText("메모(선택)"), { target: { value: "알바" } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));

    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ categoryId: "c_2" }));
    expect(success).toHaveBeenCalledWith("지출을 저장했어요");
    const saved = getDb().expenses.find((e) => e.amount === 12000 && e.memo === "알바");
    expect(saved).toMatchObject({ businessDate: TODAY, categoryId: "c_2" });
  });

  it("금액 없이 저장하면 오류를 보여주고 요청하지 않아요", async () => {
    const { onDone } = renderForm();
    await categoryGroup();
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(await screen.findByText("금액은 0보다 커야 해요")).toBeInTheDocument();
    expect(screen.getByLabelText("금액")).toHaveAttribute("aria-invalid", "true");
    expect(onDone).not.toHaveBeenCalled();
  });

  it("고른 카테고리로 저장해요 (화살표 키로 옮기면 바로 선택)", async () => {
    const { onDone } = renderForm();
    const group = await categoryGroup();
    const first = within(group).getByRole("radio", { name: "재료비" });
    fireEvent.keyDown(first, { key: "ArrowRight" });
    expect(within(group).getByRole("radio", { name: "인건비" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    press("5", "0 두 개");
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ categoryId: "c_2" }));
  });

  it("마감한 날을 고르면 안내가 뜨고 저장할 수 없어요", async () => {
    renderForm({ date: YESTERDAY });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "마감된 날은 수정할 수 없어요. 마감을 다시 열어주세요",
    );
    expect(screen.getByRole("link", { name: "마감 화면으로" })).toHaveAttribute("href", "/closing");
    expect(screen.getByRole("button", { name: "저장" })).toBeDisabled();
  });

  it("서버가 DAY_CLOSED를 돌려줘도 같은 안내를 보여주고 값을 지켜요", async () => {
    server.use(
      http.post("*/api/v1/expenses", () =>
        HttpResponse.json(
          { error: { code: "DAY_CLOSED", message: "마감된 날이에요" } },
          { status: 409 },
        ),
      ),
    );
    const { onDone } = renderForm();
    await categoryGroup();
    press("9", "0 두 개");
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(await screen.findByRole("link", { name: "마감 화면으로" })).toBeInTheDocument();
    expect(screen.getByLabelText("금액")).toHaveValue("900");
    expect(onDone).not.toHaveBeenCalled();
  });

  it("서버 오류는 폼 안에 알리고 다시 저장할 수 있어요", async () => {
    server.use(
      http.post("*/api/v1/expenses", () =>
        HttpResponse.json({ error: { code: "INTERNAL", message: "x" } }, { status: 500 }),
      ),
    );
    renderForm();
    await categoryGroup();
    press("3");
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "문제가 생겼어요. 잠시 후 다시 시도해 주세요",
    );
    expect(screen.getByRole("button", { name: "저장" })).toBeEnabled();
  });
});

describe("AddExpenseForm (데스크탑)", () => {
  it("키패드 없이 금액을 직접 타이핑하고 취소 버튼이 있어요", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: true,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const onCancel = vi.fn();
    renderForm({ onCancel });
    await categoryGroup();
    expect(screen.queryByRole("group", { name: "숫자 키패드" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("금액"), { target: { value: "45,000" } });
    expect(screen.getByLabelText("금액")).toHaveValue("45,000");
    fireEvent.click(screen.getByRole("button", { name: "취소" }));
    expect(onCancel).toHaveBeenCalled();
  });
});
