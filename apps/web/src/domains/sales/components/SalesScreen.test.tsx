import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { makeQueryClient } from "@/shared/api";
import { addDays, todayKst } from "@/shared/lib";
import { setMockScenario } from "@/shared/mocks";
import { setupMockApi } from "@/shared/test";

import { useSalesPeriodStore } from "../model/period.store";
import { SalesScreen } from "./SalesScreen";

setupMockApi();

function stubWide(matches: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

beforeEach(() => {
  stubWide(true);
  useSalesPeriodStore.getState().reset();
});
afterEach(() => vi.unstubAllGlobals());

const TODAY = todayKst();

function renderScreen() {
  const client = makeQueryClient();
  client.setDefaultOptions({
    queries: { retry: false, staleTime: 30_000 },
    mutations: { retry: 0 },
  });
  render(
    <QueryClientProvider client={client}>
      <SalesScreen addAction={<button type="button">매출 입력</button>} />
    </QueryClientProvider>,
  );
  return client;
}

describe("SalesScreen", () => {
  it("h1 매출과 이번 달 합계 카드, 날짜 그룹(h2)을 보여줘요", async () => {
    renderScreen();
    expect(screen.getByRole("heading", { level: 1, name: "매출" })).toBeInTheDocument();
    expect(await screen.findByText(/매출$/, { selector: "h2" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "이번 달" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getAllByRole("heading", { level: 2 }).length).toBeGreaterThan(1);
  });

  it("행을 누르면 매출 수정 시트가 열려요", async () => {
    renderScreen();
    const rows = await screen.findAllByRole("button", { name: /수정$/ });
    const first = rows[0];
    if (!first) throw new Error("행이 없어요");
    fireEvent.click(first);
    const dialog = await screen.findByRole("dialog", { name: "매출 수정" });
    expect(within(dialog).getByRole("button", { name: "저장" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "삭제" })).toBeInTheDocument();
  });

  it("수정 시트에서 금액을 바꿔 저장하면 시트가 닫혀요", async () => {
    renderScreen();
    const [first] = await screen.findAllByRole("button", { name: /수정$/ });
    if (!first) throw new Error("행이 없어요");
    fireEvent.click(first);
    const dialog = await screen.findByRole("dialog", { name: "매출 수정" });
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "저장" })).toBeEnabled());
    fireEvent.change(within(dialog).getByLabelText("현금"), { target: { value: "1234" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "저장" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("삭제는 확인한 뒤에 지우고 시트를 닫아요", async () => {
    renderScreen();
    const before = (await screen.findAllByRole("button", { name: /수정$/ })).length;
    const [first] = screen.getAllByRole("button", { name: /수정$/ });
    if (!first) throw new Error("행이 없어요");
    fireEvent.click(first);
    const dialog = await screen.findByRole("dialog", { name: "매출 수정" });
    const del = within(dialog).getByRole("button", { name: "삭제" });
    // 마감 여부를 확인하는 동안은 막혀 있어요
    await waitFor(() => expect(del).toBeEnabled());
    fireEvent.click(del);
    const confirm = await screen.findByRole("alertdialog", { name: "이 매출을 삭제할까요?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "삭제" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: /수정$/ })).toHaveLength(before - 1),
    );
  });

  it("마감한 날(어제)의 매출은 읽기 전용이에요", async () => {
    renderScreen();
    const yesterday = new RegExp(
      `^${Number(addDays(TODAY, -1).slice(5, 7))}월 ${Number(addDays(TODAY, -1).slice(8))}일 매출`,
    );
    const rows = await screen.findAllByRole("button", { name: yesterday });
    const first = rows[0];
    if (!first) throw new Error("어제 행이 없어요");
    fireEvent.click(first);
    const dialog = await screen.findByRole("dialog", { name: "매출 수정" });
    expect(await within(dialog).findByText("마감했어요")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "저장" })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "삭제" })).toBeDisabled();
  });

  it("빈 상태면 첫 매출 입력을 안내해요", async () => {
    setMockScenario("empty");
    renderScreen();
    expect(await screen.findByText("아직 매출 기록이 없어요")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "매출 입력" }).length).toBeGreaterThan(0);
  });

  it("불러오지 못하면 오류와 다시 시도를 보여줘요", async () => {
    setMockScenario("error");
    renderScreen();
    expect(await screen.findByText("매출을 불러오지 못했어요")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "다시 시도" })).toBeInTheDocument();
  });

  it("직접 선택에서 92일을 넘기면 기간 오류를 보여줘요", async () => {
    renderScreen();
    await screen.findAllByRole("button", { name: /수정$/ });
    fireEvent.click(screen.getByRole("radio", { name: "직접 선택" }));
    fireEvent.change(screen.getByLabelText("시작일"), { target: { value: addDays(TODAY, -100) } });
    expect(await screen.findByRole("alert")).toHaveTextContent("기간은 92일까지 볼 수 있어요");
  });
});
