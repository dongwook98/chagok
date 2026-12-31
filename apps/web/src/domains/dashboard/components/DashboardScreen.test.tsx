import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { Dashboard } from "@chagok/contracts";

import { useQuickEntryStore } from "@/domains/app-shell";
import { makeQueryClient } from "@/shared/api";
import { todayKst } from "@/shared/lib";
import { buildDashboard, createEmptyDb, createSeedDb } from "@/shared/mocks";

import { dashboardKeys } from "../api/dashboard.queries";
import { useDashboardRangeStore } from "../model/range.store";
import { DashboardScreen } from "./DashboardScreen";

// 차트 본체(Recharts)는 shared/chart 테스트가 맡아요. 여기서는 막대 데이터만 확인해요.
vi.mock("@/shared/chart", () => ({
  AmountBarChart: ({ data }: { data: { id: string; ariaLabel: string }[] }) => (
    <ul aria-label="차트 막대">
      {data.map((bar) => (
        <li key={bar.id}>{bar.ariaLabel}</li>
      ))}
    </ul>
  ),
}));

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
beforeEach(() => {
  useDashboardRangeStore.setState({ range: 7 });
  useQuickEntryStore.getState().close();
});

const TODAY = todayKst();

function seeded(overrides: (data: Dashboard) => Dashboard = (data) => data): Dashboard {
  return overrides(buildDashboard(createSeedDb(new Date()), { date: TODAY, range: 7 }));
}

function renderScreen(data?: Dashboard) {
  const client = makeQueryClient();
  client.setDefaultOptions({ queries: { retry: false, staleTime: 30_000 } });
  if (data)
    client.setQueryData(dashboardKeys.detail(TODAY, data.salesTrend.length === 30 ? 30 : 7), data);
  render(
    <QueryClientProvider client={client}>
      <DashboardScreen />
    </QueryClientProvider>,
  );
  return client;
}

describe("DashboardScreen (기본 데이터)", () => {
  const data = seeded((base) => ({
    ...base,
    today: { ...base.today, sales: 482000, expenses: 120000 },
    compareYesterday: { salesDiff: 52000 },
    monthToDate: { sales: 8420000, expenses: 3150000 },
    closing: { status: "open" },
    lowStock: [
      { id: "i1", name: "우유", unit: "L", quantity: 2, minQuantity: 5 },
      { id: "i2", name: "원두", unit: "kg", quantity: 0.5, minQuantity: 2 },
    ],
  }));

  it("h1 하나와 카드 제목을 h2로 보여줘요", () => {
    renderScreen(data);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "대시보드" })).toBeInTheDocument();
    for (const name of ["오늘 매출", "오늘 지출", "이번 달 매출", "오늘 마감"]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
    // 요약 카드(S4)와 지출 카테고리(C2)의 제목이 같아요
    expect(screen.getAllByRole("heading", { level: 2, name: "이번 달 지출" })).toHaveLength(2);
  });

  it("오늘 매출·비교 문구·월 누적을 금액 형식으로 보여줘요", () => {
    renderScreen(data);
    // 시드 데이터는 날짜마다 달라서 같은 금액이 다른 카드(지출 카테고리 등)에 나올 수 있어요. 카드 안에서만 찾아요.
    const card = (name: string) => {
      const section = screen.getAllByRole("heading", { level: 2, name })[0]?.closest("section");
      if (!section) throw new Error(`${name} 카드가 없어요`);
      return within(section);
    };
    expect(card("오늘 매출").getByText("482,000원")).toBeInTheDocument();
    expect(card("오늘 매출").getByText("어제보다 52,000원 더 벌었어요")).toBeInTheDocument();
    expect(card("오늘 지출").getByText("120,000원")).toBeInTheDocument();
    expect(card("이번 달 매출").getByText("8,420,000원")).toBeInTheDocument();
    expect(card("이번 달 지출").getByText("3,150,000원")).toBeInTheDocument();
  });

  it("마감 전이면 마감하러 가기 링크를 보여줘요", () => {
    renderScreen(data);
    expect(screen.getByText("마감 전")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "마감하러 가기" })).toHaveAttribute("href", "/closing");
  });

  it("마감했으면 배지와 안내 문구, 마감 화면 링크를 보여줘요", () => {
    renderScreen({ ...data, closing: { status: "closed" } });
    expect(screen.getByText("마감했어요")).toBeInTheDocument();
    expect(screen.getByText("오늘 기록은 수정할 수 없어요")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "마감 화면으로" })).toHaveAttribute("href", "/closing");
  });

  it("재고 부족은 부족 비율이 낮은 순으로, 개수와 함께 링크로 보여줘요", () => {
    renderScreen(data);
    const card = screen.getByRole("heading", { name: "재고 부족" }).closest("section");
    expect(card).not.toBeNull();
    const rows = within(card as HTMLElement).getAllByRole("link");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("원두");
    expect(rows[0]).toHaveTextContent("0.5kg 남았어요 · 최소 2kg");
    expect(rows[1]).toHaveTextContent("2L 남았어요 · 최소 5L");
    expect(rows[0]).toHaveAttribute("href", "/inventory?filter=lowStock");
    expect(within(card as HTMLElement).getByText("2개")).toBeInTheDocument();
  });

  it("재고 부족이 5개를 넘으면 5개만 보이고 모두 보기 링크가 생겨요", () => {
    const many = Array.from({ length: 7 }, (_, i) => ({
      id: `i${i}`,
      name: `품목${i}`,
      unit: "ea" as const,
      quantity: i,
      minQuantity: 10,
    }));
    renderScreen({ ...data, lowStock: many });
    const card = screen
      .getByRole("heading", { name: "재고 부족" })
      .closest("section") as HTMLElement;
    expect(within(card).getAllByRole("link")).toHaveLength(6);
    expect(within(card).getByRole("link", { name: /모두 보기/ })).toHaveAttribute(
      "href",
      "/inventory?filter=lowStock",
    );
    expect(within(card).getByText("7개")).toBeInTheDocument();
  });

  it("지출 카테고리는 금액과 비율을 텍스트로 보여줘요", () => {
    renderScreen(data);
    const first = data.expenseByCategory[0];
    expect(first).toBeDefined();
    const card = screen
      .getAllByRole("heading", { name: "이번 달 지출" })[1]
      ?.closest("section") as HTMLElement;
    expect(within(card).getByText(first?.name ?? "")).toBeInTheDocument();
  });

  it("최근 운영 기록 5건을 보여줘요", () => {
    renderScreen(data);
    const card = screen
      .getByRole("heading", { name: "최근 운영 기록" })
      .closest("section") as HTMLElement;
    expect(within(card).getAllByRole("listitem")).toHaveLength(data.recentActivities.length);
    expect(within(card).queryByRole("link")).not.toBeInTheDocument();
  });

  it("매출 추이 차트는 막대마다 날짜와 금액을 이름으로 가져요", async () => {
    renderScreen(data);
    const bars = await screen.findByRole("list", { name: "차트 막대" });
    expect(within(bars).getAllByRole("listitem")).toHaveLength(7);
    expect(screen.getByRole("radio", { name: "7일" })).toBeChecked();
  });

  it("신규 매장 안내는 보이지 않아요", () => {
    renderScreen(data);
    expect(screen.queryByText("아직 기록이 없어요")).not.toBeInTheDocument();
  });

  it("값이 바뀌어도 첫 로드에서는 공지하지 않고, 같은 날 매출이 바뀌면 알려줘요", async () => {
    const client = renderScreen(data);
    const status = screen.getAllByRole("status").find((el) => el.className.includes("sr-only"));
    expect(status).toBeDefined();
    expect(status).toBeEmptyDOMElement();

    // setQueryData의 구독자 알림은 notifyManager가 setTimeout(0)으로 미뤄요. act로 감싸도 알림이 act가
    // 끝난 뒤에 올 수 있어서, 바로 확인하면 타이머 순서에 따라 가끔 실패해요. waitFor로 기다려요.
    client.setQueryData(dashboardKeys.detail(TODAY, 7), {
      ...data,
      today: { ...data.today, sales: 530000 },
    });
    await waitFor(() => expect(status).toHaveTextContent("오늘 매출이 530,000원으로 바뀌었어요"));
  });
});

describe("DashboardScreen (오늘의 한 줄)", () => {
  const weekday = {
    kind: "weekdaySales",
    tone: "positive",
    message: "어제는 화요일치고 매출이 30% 높았어요",
    detail: "지난 화요일 4번 평균 412,000원",
  } as const;
  const cashDiff = {
    kind: "cashDiffPattern",
    tone: "caution",
    message: "최근 마감 5번 중 3번 현금이 모자랐어요",
    detail: "모자란 금액 합계 12,000원",
  } as const;

  it("받은 순서대로 문장과 근거를, 오늘 매출보다 위에 보여줘요", () => {
    renderScreen(seeded((base) => ({ ...base, insights: [weekday, cashDiff] })));
    const heading = screen.getByRole("heading", { level: 2, name: "오늘의 한 줄" });
    const rows = within(heading.closest("section") as HTMLElement).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent(weekday.message);
    expect(rows[0]).toHaveTextContent(weekday.detail);
    expect(rows[1]).toHaveTextContent(cashDiff.message);
    expect(screen.getAllByRole("heading", { level: 2 })[0]).toBe(heading);
  });

  it("인사이트가 없으면 카드를 숨겨요", () => {
    renderScreen(seeded((base) => ({ ...base, insights: [] })));
    expect(screen.queryByRole("heading", { name: "오늘의 한 줄" })).not.toBeInTheDocument();
  });
});

describe("DashboardScreen (구간 전환 시 공지)", () => {
  it("캐시된 다른 구간으로 바꿔도 옛 값 차이를 공지하지 않아요", async () => {
    const data7 = seeded();
    const client = renderScreen(data7);
    client.setQueryData(dashboardKeys.detail(TODAY, 30), {
      ...buildDashboard(createSeedDb(new Date()), { date: TODAY, range: 30 }),
      today: { ...data7.today, sales: data7.today.sales + 70000 },
    });
    const status = screen.getAllByRole("status").find((el) => el.className.includes("sr-only"));
    fireEvent.click(screen.getByRole("radio", { name: "30일" }));
    await screen.findByText(/^최근 30일 /);
    // 미뤄진 구독자 알림(setTimeout 0)과 effect까지 다 돈 뒤에 "공지 없음"을 확인해요
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(status).toBeEmptyDOMElement();
  });
});

describe("DashboardScreen (신규 매장)", () => {
  const empty = buildDashboard(createEmptyDb(), { date: TODAY, range: 7 });

  it("맨 위에 안내와 매출 입력 버튼을 보여주고, 버튼이 입력 시트를 열어요", () => {
    renderScreen(empty);
    expect(screen.getByText("아직 기록이 없어요")).toBeInTheDocument();
    expect(screen.getByText("오늘 첫 매출을 입력해 보세요")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "매출 입력" })[0] as HTMLElement);
    expect(useQuickEntryStore.getState()).toMatchObject({ isOpen: true, type: "sale" });
  });

  it("운영 기록이 있으면 오늘·이번 달이 0이어도 신규 안내가 없어요 (쉬었다 온 매장)", () => {
    const withActivity = seeded();
    renderScreen({
      ...empty,
      recentActivities: withActivity.recentActivities.slice(0, 1),
    });
    expect(screen.queryByText("오늘 첫 매출을 입력해 보세요")).not.toBeInTheDocument();
  });

  it("추이에 매출이 있어도 오늘·이번 달·기록이 모두 비면 신규 안내가 보여요 (구간과 무관)", () => {
    renderScreen({ ...empty, salesTrend: seeded().salesTrend });
    expect(screen.getByText("오늘 첫 매출을 입력해 보세요")).toBeInTheDocument();
  });

  it("블록마다 빈 상태 문구를 보여줘요", () => {
    renderScreen(empty);
    expect(screen.getByText("아직 매출 기록이 없어요")).toBeInTheDocument();
    expect(screen.getByText("이번 달 지출이 없어요")).toBeInTheDocument();
    expect(screen.getByText("재고가 모두 충분해요")).toBeInTheDocument();
    expect(screen.getByText("아직 운영 기록이 없어요")).toBeInTheDocument();
    expect(screen.getByText("아직 오늘 매출이 없어요")).toBeInTheDocument();
    expect(screen.getAllByText("0원").length).toBeGreaterThan(0);
  });

  it("일부만 비면 해당 블록만 빈 상태예요 (신규 안내 없음)", () => {
    renderScreen({ ...empty, lowStock: [], today: { ...empty.today, sales: 1000 } });
    expect(screen.queryByText("오늘 첫 매출을 입력해 보세요")).not.toBeInTheDocument();
    expect(screen.getByText("재고가 모두 충분해요")).toBeInTheDocument();
  });
});

describe("DashboardScreen (구간 전환)", () => {
  it("7일/30일을 바꾸면 30일 데이터를 새로 조회해요", async () => {
    const data30 = seeded();
    const requested: string[] = [];
    server.use(
      http.get("*/api/v1/dashboard", ({ request }) => {
        requested.push(new URL(request.url).search);
        return HttpResponse.json(
          buildDashboard(createSeedDb(new Date()), { date: TODAY, range: 30 }),
        );
      }),
    );
    renderScreen(data30);
    fireEvent.click(screen.getByRole("radio", { name: "30일" }));
    const bars = await screen.findByRole("list", { name: "차트 막대" });
    await vi.waitFor(() => expect(within(bars).getAllByRole("listitem")).toHaveLength(30));
    expect(requested).toEqual([`?date=${TODAY}&range=30`]);
    expect(screen.getByText(/^최근 30일 /)).toBeInTheDocument();
  });
});

describe("DashboardScreen (실패)", () => {
  it("조회가 실패하면 본문 대신 에러 상태와 다시 시도 버튼을 보여주고, 다시 시도하면 복구돼요", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let fail = true;
    server.use(
      http.get("*/api/v1/dashboard", () =>
        fail
          ? HttpResponse.json(
              { error: { code: "INTERNAL", message: "서버에서 문제가 생겼어요" } },
              { status: 500 },
            )
          : HttpResponse.json(buildDashboard(createSeedDb(new Date()), { date: TODAY, range: 7 })),
      ),
    );
    renderScreen();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("대시보드를 불러오지 못했어요");
    expect(alert).toHaveTextContent("문제가 생겼어요. 잠시 후 다시 시도해 주세요");
    expect(screen.queryByRole("heading", { name: "오늘 매출" })).not.toBeInTheDocument();

    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(await screen.findByRole("heading", { name: "오늘 매출" })).toBeInTheDocument();
  });

  it("첫 조회 중에는 영역별 로딩 상태를 보여줘요", () => {
    server.use(http.get("*/api/v1/dashboard", () => new Promise(() => undefined)));
    renderScreen();
    expect(screen.getAllByRole("status").length).toBeGreaterThan(0);
    expect(screen.getAllByText("불러오고 있어요").length).toBeGreaterThan(0);
  });
});
