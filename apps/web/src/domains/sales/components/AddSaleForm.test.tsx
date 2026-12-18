import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { makeQueryClient } from "@/shared/api";
import { addDays, todayKst } from "@/shared/lib";
import { buildClosing } from "@/shared/mocks";
import { setupMockApi } from "@/shared/test";

import { AddSaleForm } from "./AddSaleForm";

const server = setupMockApi();

function stubWide(matches: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}
afterEach(() => vi.unstubAllGlobals());

const TODAY = todayKst();

function renderForm(date = TODAY) {
  const client = makeQueryClient();
  client.setDefaultOptions({ queries: { retry: false }, mutations: { retry: 0 } });
  const onDone = vi.fn();
  const onDirtyChange = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <AddSaleForm date={date} onDone={onDone} onDirtyChange={onDirtyChange} />
    </QueryClientProvider>,
  );
  return { onDone, onDirtyChange };
}

describe("AddSaleForm (모바일 키패드)", () => {
  beforeEach(() => stubWide(false));

  it("키패드로 활성 행(카드)에 금액을 넣으면 합계가 바뀌고 dirty가 돼요", async () => {
    const { onDirtyChange } = renderForm();
    for (const key of ["1", "2", "0 두 개", "0 두 개"])
      fireEvent.click(screen.getByRole("button", { name: key }));
    expect(screen.getByLabelText("카드")).toHaveValue("120,000");
    expect(screen.getAllByText("120,000원").length).toBeGreaterThan(0);
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(true));
  });

  it("오늘 지금까지 합계를 보여줘요", async () => {
    renderForm();
    expect(await screen.findByText(/^오늘 지금까지 [\d,]+원$/)).toBeInTheDocument();
  });

  it("금액 없이 저장하면 합계 아래 오류를 보여줘요", async () => {
    const { onDone } = renderForm();
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(await screen.findByText("금액을 하나 이상 입력해 주세요")).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("저장하면 한 번만 요청하고 onDone을 불러요", async () => {
    let posts = 0;
    server.events.on("request:start", ({ request }) => {
      if (request.method === "POST" && request.url.endsWith("/sales")) posts += 1;
    });
    const { onDone } = renderForm();
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    fireEvent.click(screen.getByRole("button", { name: "0 두 개" }));
    const save = screen.getByRole("button", { name: "저장" });
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(posts).toBe(1);
    server.events.removeAllListeners();
  });

  it("마감한 날(어제)을 고르면 안내를 보여주고 저장을 막아요", async () => {
    renderForm(addDays(TODAY, -1));
    expect(await screen.findByText(/마감된 날은 수정할 수 없어요/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "저장" })).toBeDisabled();
  });

  it("서버가 DAY_CLOSED를 돌려줘도 같은 안내를 보여주고 값을 그대로 둬요", async () => {
    // 폼을 연 뒤 다른 탭에서 마감한 상황: 저장하면 409, 마감 조회는 그때부터 closed
    let closedNow = false;
    server.use(
      http.post("*/api/v1/sales", () => {
        closedNow = true;
        return HttpResponse.json(
          { error: { code: "DAY_CLOSED", message: "마감된 날이에요" } },
          { status: 409 },
        );
      }),
      http.get("*/api/v1/closings/:date", ({ params }) =>
        HttpResponse.json(
          buildClosing({ date: String(params.date), status: closedNow ? "closed" : "open" }),
        ),
      ),
    );
    const { onDone } = renderForm();
    fireEvent.click(screen.getByRole("button", { name: "7" }));
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(await screen.findByText(/마감된 날은 수정할 수 없어요/)).toBeInTheDocument();
    expect(screen.getByLabelText("카드")).toHaveValue("7");
    // 마감 조회를 다시 받은 뒤에도 같은 상태예요
    await waitFor(() => expect(screen.getByRole("button", { name: "저장" })).toBeDisabled());
    expect(screen.getByText(/마감된 날은 수정할 수 없어요/)).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("서버 오류면 시트 안에 알림을 띄우고 다시 저장할 수 있어요", async () => {
    server.use(
      http.post("*/api/v1/sales", () =>
        HttpResponse.json({ error: { code: "INTERNAL", message: "x" } }, { status: 500 }),
      ),
    );
    renderForm();
    fireEvent.click(screen.getByRole("button", { name: "7" }));
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(
      await screen.findByText("문제가 생겼어요. 잠시 후 다시 시도해 주세요"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "저장" })).toBeEnabled();
  });

  it("오늘 이후 날짜는 저장하지 않아요", async () => {
    const { onDone } = renderForm();
    fireEvent.change(screen.getByLabelText("날짜"), { target: { value: addDays(TODAY, 1) } });
    fireEvent.click(screen.getByRole("button", { name: "3" }));
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(await screen.findByText("오늘 이후 날짜는 선택할 수 없어요")).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });
});

describe("AddSaleForm (데스크탑)", () => {
  beforeEach(() => stubWide(true));

  it("키패드 없이 금액을 직접 입력해요", () => {
    renderForm();
    expect(screen.queryByRole("group", { name: "숫자 키패드" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("현금"), { target: { value: "30000" } });
    expect(screen.getByLabelText("현금")).toHaveValue("30,000");
  });
});
