import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { makeQueryClient } from "@/shared/api";
import { addDays, formatMonthDay, todayKst } from "@/shared/lib";
import { buildClosing, getDb, setMockScenario } from "@/shared/mocks";
import { setupMockApi } from "@/shared/test";
import { Toaster } from "@/shared/ui";

import { ClosingScreen } from "./ClosingScreen";

setupMockApi();

/** 마감 화면은 폭과 상관없이 직접 타이핑이지만, 모바일(<768)에서도 그런지 같이 확인해요 */
function stubWide(matches: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

beforeEach(() => stubWide(false));
afterEach(() => vi.unstubAllGlobals());

const TODAY = todayKst();
const YESTERDAY = addDays(TODAY, -1);

function renderScreen(initialDate?: string) {
  const client = makeQueryClient();
  client.setDefaultOptions({ queries: { retry: false }, mutations: { retry: 0 } });
  render(
    <QueryClientProvider client={client}>
      <ClosingScreen initialDate={initialDate} />
      <Toaster />
    </QueryClientProvider>,
  );
}

async function findCashCounted() {
  return screen.findByLabelText("실제 현금");
}

describe("ClosingScreen", () => {
  it("오늘은 마감 전: 시작 시재 기본값, 실제 현금은 빈 칸, 예상 현금이 핵심 숫자예요", async () => {
    renderScreen();
    expect(screen.getByRole("heading", { level: 1, name: "마감" })).toBeInTheDocument();
    const counted = await findCashCounted();
    expect(counted).toHaveValue("");
    expect(counted).toHaveAttribute("inputMode", "numeric");
    expect(counted).toHaveAttribute("aria-required", "true");
    expect(screen.getByLabelText("시작 시재")).not.toHaveValue("");
    expect(screen.getByText("마감 전")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "오늘 합계" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "다음 날" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "마감하기" })).toBeEnabled();
  });

  it("실제 현금 없이 마감하면 필수 오류를 보여줘요", async () => {
    renderScreen();
    await findCashCounted();
    fireEvent.click(screen.getByRole("button", { name: "마감하기" }));
    expect(await screen.findByText("실제 현금을 입력해 주세요")).toBeInTheDocument();
    expect(screen.getByLabelText("실제 현금")).toHaveAttribute("aria-invalid", "true");
  });

  it("실제 현금을 넣으면 차액을 바로 계산하고, 마감하면 읽기 전용이 돼요", async () => {
    renderScreen();
    await findCashCounted();
    fireEvent.change(screen.getByLabelText("시작 시재"), { target: { value: "0" } });
    fireEvent.change(await findCashCounted(), { target: { value: "0" } });
    // 시작 시재 0 + 현금 매출 → 실제 0원이면 현금 매출만큼 부족하거나(매출 있음) 딱 맞아요(매출 없음)
    expect(await screen.findByText(/부족해요$|현금이 딱 맞아요/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "마감하기" }));
    expect(await screen.findByRole("button", { name: "마감 다시 열기" })).toBeInTheDocument();
    expect(screen.getByText("마감했어요")).toBeInTheDocument();
    expect(screen.getByLabelText("실제 현금")).toHaveAttribute("readonly");
    expect(screen.getByText(/에 마감했어요$/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("마감했어요")).toHaveFocus());
  });

  it("마감한 날을 확인 후 다시 열면 이전 값으로 채운 채 편집할 수 있어요", async () => {
    renderScreen(YESTERDAY);
    fireEvent.click(await screen.findByRole("button", { name: "마감 다시 열기" }));
    const dialog = await screen.findByRole("alertdialog", { name: "마감을 다시 열까요?" });
    expect(within(dialog).getByText(new RegExp(formatMonthDay(YESTERDAY)))).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "취소" })).toHaveFocus();
    fireEvent.click(within(dialog).getByRole("button", { name: "다시 열기" }));

    expect(await screen.findByRole("button", { name: "다시 마감하기" })).toBeInTheDocument();
    expect(screen.getByText("다시 열었어요")).toBeInTheDocument();
    expect(screen.getByLabelText("실제 현금")).not.toHaveValue("");
    await waitFor(() => expect(screen.getByLabelText("시작 시재")).toHaveFocus());
  });

  it("이전 날로 이동하면 그날 마감 정보를 보여줘요", async () => {
    renderScreen();
    await findCashCounted();
    fireEvent.click(screen.getByRole("button", { name: "이전 날" }));
    expect(
      await screen.findByRole("heading", { level: 2, name: `${formatMonthDay(YESTERDAY)} 합계` }),
    ).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "마감 다시 열기" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "다음 날" })).toBeEnabled();
  });

  it("다른 기기에서 먼저 마감했으면 오류 토스트를 띄우고 읽기 전용으로 바꿔요", async () => {
    renderScreen();
    fireEvent.change(await findCashCounted(), { target: { value: "1000" } });
    // 다른 기기가 먼저 마감한 상황: 목업 DB에 마감 기록을 직접 넣어요
    getDb().closings.push(buildClosing({ date: TODAY, status: "closed" }));
    fireEvent.click(screen.getByRole("button", { name: "마감하기" }));
    expect(await screen.findByText("이미 마감한 날이에요")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "마감 다시 열기" })).toBeInTheDocument();
  });

  it("기록이 없는 날은 안내를 보여주고 그래도 마감할 수 있어요", async () => {
    setMockScenario("empty");
    renderScreen();
    expect(await screen.findByText("오늘 입력한 기록이 없어요")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "마감하기" })).toBeEnabled();
  });

  it("불러오지 못하면 오류와 다시 시도를 보여줘요", async () => {
    setMockScenario("error");
    renderScreen();
    expect(await screen.findByText("마감 정보를 불러오지 못했어요")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "다시 시도" })).toBeInTheDocument();
  });
});
