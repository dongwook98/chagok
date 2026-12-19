import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { addDays, formatKoreanDate, formatWon, todayKst } from "@/shared/lib";
import { getDb, setMockScenario } from "@/shared/mocks";
import { createQueryWrapper, setupMockApi } from "@/shared/test";
import { toast } from "@/shared/ui";

import { INITIAL_EXPENSE_FILTER, useExpenseFilterStore } from "../model/filter.store";
import { ExpensesScreen } from "./ExpensesScreen";

const server = setupMockApi();
beforeEach(() => {
  vi.restoreAllMocks();
  useExpenseFilterStore.setState(INITIAL_EXPENSE_FILTER);
});

const TODAY = todayKst();

function renderScreen() {
  const { wrapper: Wrapper } = createQueryWrapper();
  render(
    <Wrapper>
      <ExpensesScreen addAction={<button type="button">지출 입력</button>} />
    </Wrapper>,
  );
}

/** 수정 시트는 마감 여부를 확인할 때까지 잠겨 있어요 */
async function openEditable(row: HTMLElement) {
  fireEvent.click(row);
  const sheet = screen.getByRole("dialog", { name: "지출 수정" });
  await waitFor(() => expect(within(sheet).getByRole("button", { name: "삭제" })).toBeEnabled());
  return sheet;
}

const todayRow = () => screen.findByRole("button", { name: new RegExp(`재료비 85,000원.*수정$`) });

describe("ExpensesScreen", () => {
  it("제목·기간 합계·날짜 그룹을 보여줘요", async () => {
    renderScreen();
    expect(screen.getByRole("heading", { level: 1, name: "지출" })).toBeInTheDocument();
    await todayRow();
    const monthItems = getDb().expenses.filter(
      (e) => e.businessDate >= `${TODAY.slice(0, 7)}-01` && e.businessDate <= TODAY,
    );
    const total = monthItems.reduce((sum, e) => sum + e.amount, 0);
    expect(screen.getByText(`이 기간 지출은 ${formatWon(total)}이에요`)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: formatKoreanDate(TODAY) }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "이번 달" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "전체" })).toHaveAttribute("aria-checked", "true");
  });

  it("카테고리를 고르면 그 카테고리 지출만 보여줘요", async () => {
    renderScreen();
    await todayRow();
    fireEvent.click(screen.getByRole("radio", { name: "임대료" }));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /재료비 .*수정$/ })).not.toBeInTheDocument(),
    );
    for (const row of screen.queryAllByRole("button", { name: /수정$/ }))
      expect(row).toHaveAccessibleName(/임대료/);
  });

  it("직접 선택에서 기간이 뒤집히면 필터 아래에 오류를 보여줘요", async () => {
    renderScreen();
    await todayRow();
    fireEvent.click(screen.getByRole("radio", { name: "직접 선택" }));
    fireEvent.change(screen.getByLabelText("시작일"), { target: { value: TODAY } });
    fireEvent.change(screen.getByLabelText("종료일"), { target: { value: addDays(TODAY, -3) } });
    expect(await screen.findByText("시작일이 종료일보다 늦어요")).toBeInTheDocument();
    // 기간이 잘못된 동안에도 마지막으로 유효했던 목록을 계속 보여줘요
    expect(await todayRow()).toBeInTheDocument();
  });

  it("고른 카테고리가 삭제됐으면 전체로 보여주고 전체로 조회해요", async () => {
    useExpenseFilterStore.setState({ categoryId: "c_deleted" });
    renderScreen();
    await todayRow();
    expect(screen.getByRole("radio", { name: "전체" })).toHaveAttribute("aria-checked", "true");
  });

  it("행을 누르면 수정 시트가 열리고, 금액을 바꿔 저장해요", async () => {
    const success = vi.spyOn(toast, "success");
    renderScreen();
    const sheet = await openEditable(await todayRow());
    const keypad = within(sheet).getByRole("group", { name: "숫자 키패드" });
    fireEvent.click(within(keypad).getByRole("button", { name: "0" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "저장" }));
    await waitFor(() => expect(success).toHaveBeenCalledWith("지출을 수정했어요"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(getDb().expenses.some((e) => e.amount === 850000 && e.businessDate === TODAY)).toBe(
      true,
    );
  });

  it("삭제는 확인한 뒤에만 지워요", async () => {
    const success = vi.spyOn(toast, "success");
    renderScreen();
    await openEditable(await todayRow());
    const before = getDb().expenses.length;
    fireEvent.click(screen.getByRole("button", { name: "삭제" }));
    const confirm = screen.getByRole("alertdialog", { name: "이 지출을 삭제할까요?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "취소" }));
    expect(getDb().expenses).toHaveLength(before);

    fireEvent.click(screen.getByRole("button", { name: "삭제" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "삭제" }));
    await waitFor(() => expect(success).toHaveBeenCalledWith("지출을 삭제했어요"));
    expect(getDb().expenses).toHaveLength(before - 1);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("값을 바꾼 채로 닫으려 하면 확인을 물어요", async () => {
    renderScreen();
    const sheet = await openEditable(await todayRow());
    fireEvent.click(within(sheet).getByRole("button", { name: "1" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "닫기" }));
    const confirm = screen.getByRole("alertdialog", { name: "입력한 내용을 닫을까요?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "닫기" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("마감한 날의 지출은 읽기 전용이에요", async () => {
    renderScreen();
    await todayRow();
    const yesterday = addDays(TODAY, -1);
    const row = getDb().expenses.find((e) => e.businessDate === yesterday);
    if (!row) throw new Error("어제 지출이 시드에 있어야 해요");
    fireEvent.click(
      screen
        .getAllByRole("button", { name: /수정$/ })
        .find(
          (el) =>
            el.getAttribute("aria-label")?.includes(formatWon(row.amount)) &&
            el.closest("section")?.querySelector("h2")?.textContent === formatKoreanDate(yesterday),
        ) as HTMLElement,
    );
    const sheet = screen.getByRole("dialog", { name: "지출 수정" });
    expect(await within(sheet).findByText("마감했어요")).toBeInTheDocument();
    expect(within(sheet).getByRole("alert")).toHaveTextContent("마감된 날은 수정할 수 없어요");
    expect(within(sheet).getByRole("button", { name: "저장" })).toBeDisabled();
    expect(within(sheet).getByRole("button", { name: "삭제" })).toBeDisabled();
  });

  it("보관된 카테고리는 선택된 채로 보이지만 고를 수 없어요", async () => {
    // 목업 DB에서 "기타"(c_6)를 보관하고, 오늘 지출 하나를 그 카테고리로 옮겨요
    const db = getDb();
    const target = db.expenseCategories.find((c) => c.id === "c_6");
    if (!target) throw new Error("c_6 카테고리가 시드에 있어야 해요");
    db.expenseCategories = db.expenseCategories.filter((c) => c.id !== "c_6");
    db.archived.expenseCategories.push(target);
    db.expenses = db.expenses.map((e) =>
      e.businessDate === TODAY && e.amount === 85000
        ? { ...e, categoryId: "c_6", categoryName: target.name }
        : e,
    );
    renderScreen();
    fireEvent.click(await screen.findByRole("button", { name: /기타 85,000원.*수정$/ }));
    const sheet = screen.getByRole("dialog", { name: "지출 수정" });
    const archived = await within(sheet).findByRole("radio", { name: /삭제한 카테고리/ });
    expect(archived).toHaveAttribute("aria-checked", "true");
    expect(archived).toHaveAttribute("aria-disabled", "true");
  });

  it("기록이 없으면 첫 사용 빈 상태와 지출 입력 버튼을 보여줘요", async () => {
    act(() => setMockScenario("empty"));
    renderScreen();
    expect(await screen.findByText("아직 지출 기록이 없어요")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "지출 입력" }).length).toBeGreaterThan(0);
  });

  it("불러오지 못하면 오류와 다시 시도를 보여줘요", async () => {
    server.use(
      http.get("*/api/v1/expenses", () =>
        HttpResponse.json({ error: { code: "INTERNAL", message: "x" } }, { status: 500 }),
      ),
    );
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    renderScreen();
    expect(await screen.findByText("지출을 불러오지 못했어요")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "다시 시도" })).toBeInTheDocument();
  });
});
