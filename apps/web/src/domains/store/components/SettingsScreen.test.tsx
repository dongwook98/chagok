import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { http } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { makeQueryClient } from "@/shared/api";
import { getDb } from "@/shared/mocks";
import { setupMockApi } from "@/shared/test";
import { toast } from "@/shared/ui";

import { SettingsScreen } from "./SettingsScreen";

const server = setupMockApi();

function stubWide(matches: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

beforeEach(() => stubWide(true));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function renderScreen() {
  const client = makeQueryClient();
  client.setDefaultOptions({
    queries: { retry: false, staleTime: 30_000 },
    mutations: { retry: 0 },
  });
  render(
    <QueryClientProvider client={client}>
      <SettingsScreen accountCard={<section aria-label="계정 슬롯" />} />
    </QueryClientProvider>,
  );
  return client;
}

async function loaded() {
  await screen.findByRole("heading", { level: 1, name: "민지네 카페" });
  await screen.findByRole("list", { name: "지출 카테고리 목록" });
}

function rowOf(name: string) {
  const row = screen.getByText(name, { selector: "span" }).closest("li");
  if (!row) throw new Error(`${name} 행이 없어요`);
  return within(row);
}

describe("SettingsScreen · 매장 정보", () => {
  it("h1은 매장 이름이고 업종 배지·카드 제목 h2·계정 슬롯을 그려요", async () => {
    renderScreen();
    await loaded();
    expect(screen.getByRole("heading", { level: 1 }).parentElement).toHaveTextContent(
      "민지네 카페카페",
    );
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(["매장 정보", "지출 카테고리"]);
    expect(screen.getByRole("region", { name: "계정 슬롯" })).toBeInTheDocument();
  });

  it("저장된 값으로 폼이 채워지고, 바꾸기 전에는 저장이 비활성이에요", async () => {
    renderScreen();
    await loaded();
    expect(screen.getByLabelText("매장 이름")).toHaveValue("민지네 카페");
    expect(screen.getByRole("radio", { name: "카페" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByLabelText("기본 시작 시재")).toHaveValue("50,000");
    expect(screen.getByText("마감할 때 시작 시재에 미리 채워져요")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "저장" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("매장 이름"), { target: { value: "민지네 카페 2" } });
    expect(screen.getByRole("button", { name: "저장" })).toBeEnabled();
    fireEvent.change(screen.getByLabelText("매장 이름"), { target: { value: "민지네 카페" } });
    expect(screen.getByRole("button", { name: "저장" })).toBeDisabled();
  });

  it("저장하면 토스트가 뜨고 h1·저장 버튼이 따라 바뀌어요", async () => {
    const success = vi.spyOn(toast, "success");
    renderScreen();
    await loaded();
    fireEvent.change(screen.getByLabelText("매장 이름"), { target: { value: "  민지네 빵집 " } });
    fireEvent.click(screen.getByRole("radio", { name: "베이커리" }));
    fireEvent.change(screen.getByLabelText("기본 시작 시재"), { target: { value: "70000" } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    await waitFor(() => expect(success).toHaveBeenCalledWith("매장 정보를 저장했어요"));
    expect(
      await screen.findByRole("heading", { level: 1, name: "민지네 빵집" }),
    ).toBeInTheDocument();
    expect(getDb().store).toMatchObject({
      name: "민지네 빵집",
      businessType: "bakery",
      defaultStartingCash: 70000,
    });
    await waitFor(() => expect(screen.getByRole("button", { name: "저장" })).toBeDisabled());
  });

  it("바꾼 필드만 보내서, 다른 기기에서 바꾼 과세 유형을 되돌리지 않아요", async () => {
    const success = vi.spyOn(toast, "success");
    renderScreen();
    await loaded();
    // 화면이 열린 뒤 다른 기기에서 바뀐 상황
    getDb().store.taxType = "simplified";
    fireEvent.change(screen.getByLabelText("매장 이름"), { target: { value: "새 이름" } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    await waitFor(() => expect(success).toHaveBeenCalledWith("매장 정보를 저장했어요"));
    expect(getDb().store).toMatchObject({ name: "새 이름", taxType: "simplified" });
    await act(async () => undefined);
  });

  it("과세 유형 칩을 고르고 저장하면 바뀌어요 (저장 전에는 서버 값 그대로)", async () => {
    const success = vi.spyOn(toast, "success");
    renderScreen();
    await loaded();
    const group = screen.getByRole("radiogroup", { name: "과세 유형" });
    expect(
      within(group)
        .getAllByRole("radio")
        .map((radio) => radio.textContent),
    ).toEqual(["모름", "일반", "간이", "면세"]);
    expect(within(group).getByRole("radio", { name: "일반" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(group).toHaveAccessibleDescription("사업자등록증에서 확인할 수 있어요");

    fireEvent.click(within(group).getByRole("radio", { name: "간이" }));
    expect(within(group).getByRole("radio", { name: "간이" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(getDb().store.taxType).toBe("general");
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    await waitFor(() => expect(success).toHaveBeenCalledWith("매장 정보를 저장했어요"));
    expect(getDb().store.taxType).toBe("simplified");
    await waitFor(() => expect(screen.getByRole("button", { name: "저장" })).toBeDisabled());
    expect(within(group).getByRole("radio", { name: "간이" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("과세 유형 칩도 화살표로 옮기면 바로 선택돼요", async () => {
    renderScreen();
    await loaded();
    const group = screen.getByRole("radiogroup", { name: "과세 유형" });
    const general = within(group).getByRole("radio", { name: "일반" });
    general.focus();
    fireEvent.keyDown(general, { key: "ArrowRight" });
    const simplified = within(group).getByRole("radio", { name: "간이" });
    expect(simplified).toHaveAttribute("aria-checked", "true");
    expect(simplified).toHaveFocus();
  });

  it("이름이 비었거나 너무 길면 필드 오류를 보여주고 저장하지 않아요", async () => {
    const success = vi.spyOn(toast, "success");
    renderScreen();
    await loaded();
    const name = screen.getByLabelText("매장 이름");
    fireEvent.change(name, { target: { value: " " } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(await screen.findByText("매장 이름을 입력해 주세요")).toBeInTheDocument();
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAccessibleDescription("매장 이름을 입력해 주세요");

    fireEvent.change(name, { target: { value: "가".repeat(31) } });
    expect(name).not.toHaveAttribute("aria-invalid");
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(await screen.findByText("매장 이름은 30자까지 쓸 수 있어요")).toBeInTheDocument();
    expect(success).not.toHaveBeenCalled();
    expect(getDb().store.name).toBe("민지네 카페");
  });

  it("업종 칩은 화살표로 옮기면 바로 선택돼요 (선택된 칩만 Tab을 받아요)", async () => {
    renderScreen();
    await loaded();
    const cafe = screen.getByRole("radio", { name: "카페" });
    expect(cafe).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("radio", { name: "디저트" })).toHaveAttribute("tabindex", "-1");
    cafe.focus();
    fireEvent.keyDown(cafe, { key: "ArrowRight" });
    const dessert = screen.getByRole("radio", { name: "디저트" });
    expect(dessert).toHaveAttribute("aria-checked", "true");
    expect(dessert).toHaveFocus();
    fireEvent.keyDown(dessert, { key: "ArrowLeft" });
    fireEvent.keyDown(screen.getByRole("radio", { name: "카페" }), { key: "ArrowLeft" });
    expect(screen.getByRole("radio", { name: "기타" })).toHaveAttribute("aria-checked", "true");
  });

  it("저장이 실패하면 카드 안에 알리고 입력값은 지켜요", async () => {
    renderScreen();
    await loaded();
    server.use(
      http.patch("*/api/v1/store", () =>
        Response.json({ error: { code: "INTERNAL", message: "x" } }, { status: 500 }),
      ),
    );
    fireEvent.change(screen.getByLabelText("매장 이름"), { target: { value: "새 이름" } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "문제가 생겼어요. 잠시 후 다시 시도해 주세요",
    );
    expect(screen.getByLabelText("매장 이름")).toHaveValue("새 이름");
  });
});

describe("SettingsScreen · 지출 카테고리", () => {
  it("기본 카테고리 6개를 순서대로 보여주고 '기본' 배지가 붙어요", async () => {
    renderScreen();
    await loaded();
    const list = screen.getByRole("list", { name: "지출 카테고리 목록" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(6);
    expect(within(list).getAllByText("기본")).toHaveLength(6);
  });

  it("첫 행의 위, 마지막 행의 아래 버튼은 비활성이에요", async () => {
    renderScreen();
    await loaded();
    const items = getDb().expenseCategories;
    const first = items[0]?.name ?? "";
    const last = items[items.length - 1]?.name ?? "";
    expect(screen.getByRole("button", { name: `${first} 위로 이동` })).toBeDisabled();
    expect(screen.getByRole("button", { name: `${first} 아래로 이동` })).toBeEnabled();
    expect(screen.getByRole("button", { name: `${last} 아래로 이동` })).toBeDisabled();
  });

  it("아래로 옮기면 순서가 바뀌고 aria-live로 알려요", async () => {
    renderScreen();
    await loaded();
    const [first, second] = getDb().expenseCategories;
    if (!first || !second) throw new Error("시드 카테고리가 없어요");
    fireEvent.click(screen.getByRole("button", { name: `${first.name} 아래로 이동` }));
    const live = document.querySelector("[aria-live=polite]");
    await waitFor(() => expect(live).toHaveTextContent(`${first.name}를 2번째로 옮겼어요`));
    const names = within(screen.getByRole("list", { name: "지출 카테고리 목록" }))
      .getAllByRole("listitem")
      .map((li) => li.querySelector("span")?.textContent);
    expect(names.slice(0, 2)).toEqual([second.name, first.name]);
    expect(screen.getByRole("button", { name: `${first.name} 아래로 이동` })).toHaveFocus();
  });

  it("이름 수정은 입력창으로 포커스하고 Enter로 저장해요 (포커스는 연필 버튼으로 돌아와요)", async () => {
    const success = vi.spyOn(toast, "success");
    renderScreen();
    await loaded();
    fireEvent.click(screen.getByRole("button", { name: "재료비 이름 수정" }));
    const input = screen.getByLabelText("카테고리 이름");
    expect(input).toHaveFocus();
    fireEvent.change(input, { target: { value: "원재료" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(success).toHaveBeenCalledWith("카테고리 이름을 바꿨어요"));
    const pencil = await screen.findByRole("button", { name: "원재료 이름 수정" });
    await waitFor(() => expect(pencil).toHaveFocus());
    expect(getDb().expenseCategories[0]?.name).toBe("원재료");
  });

  it("Esc는 이름 수정을 취소하고 연필 버튼으로 포커스를 돌려요", async () => {
    renderScreen();
    await loaded();
    fireEvent.click(screen.getByRole("button", { name: "재료비 이름 수정" }));
    const input = screen.getByLabelText("카테고리 이름");
    fireEvent.change(input, { target: { value: "다른 이름" } });
    fireEvent.keyDown(input, { key: "Escape" });
    const pencil = await screen.findByRole("button", { name: "재료비 이름 수정" });
    await waitFor(() => expect(pencil).toHaveFocus());
    expect(getDb().expenseCategories[0]?.name).toBe("재료비");
  });

  it("이미 있는 이름으로 바꾸면 필드 아래에 오류를 보여줘요", async () => {
    renderScreen();
    await loaded();
    fireEvent.click(screen.getByRole("button", { name: "재료비 이름 수정" }));
    const input = screen.getByLabelText("카테고리 이름");
    fireEvent.change(input, { target: { value: "인건비" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(await screen.findByText("이미 있는 카테고리예요")).toBeInTheDocument();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveValue("인건비");
  });

  it("새 카테고리를 추가하면 목록 끝에 생기고 입력창이 비워져요", async () => {
    const success = vi.spyOn(toast, "success");
    renderScreen();
    await loaded();
    const input = screen.getByLabelText("새 카테고리 이름");
    fireEvent.change(input, { target: { value: "포장재" } });
    fireEvent.click(screen.getByRole("button", { name: "추가" }));
    await waitFor(() => expect(success).toHaveBeenCalledWith("카테고리를 추가했어요"));
    expect(await screen.findByText("포장재", { selector: "span" })).toBeInTheDocument();
    await waitFor(() => expect(input).toHaveValue(""));
  });

  it("추가 입력이 비었거나 중복이면 오류를 보여줘요", async () => {
    renderScreen();
    await loaded();
    fireEvent.click(screen.getByRole("button", { name: "추가" }));
    expect(await screen.findByText("이름을 입력해 주세요")).toBeInTheDocument();
    const input = screen.getByLabelText("새 카테고리 이름");
    fireEvent.change(input, { target: { value: "재료비" } });
    fireEvent.click(screen.getByRole("button", { name: "추가" }));
    expect(await screen.findByText("이미 있는 카테고리예요")).toBeInTheDocument();
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("삭제는 확인(기본 포커스 취소)한 뒤에 지우고 다음 행의 삭제 버튼으로 포커스가 가요", async () => {
    const success = vi.spyOn(toast, "success");
    renderScreen();
    await loaded();
    fireEvent.click(screen.getByRole("button", { name: "재료비 삭제" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("재료비 카테고리를 삭제할까요?")).toBeInTheDocument();
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "취소" })).toHaveFocus());

    fireEvent.click(within(dialog).getByRole("button", { name: "취소" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(getDb().expenseCategories).toHaveLength(6);

    fireEvent.click(screen.getByRole("button", { name: "재료비 삭제" }));
    fireEvent.click(
      await within(await screen.findByRole("alertdialog")).findByRole("button", { name: "삭제" }),
    );
    await waitFor(() => expect(success).toHaveBeenCalledWith("카테고리를 삭제했어요"));
    await waitFor(() => expect(screen.queryByText("재료비", { selector: "span" })).toBeNull());
    expect(getDb().expenseCategories).toHaveLength(5);
    const next = getDb().expenseCategories[0]?.name ?? "";
    await waitFor(() => expect(screen.getByRole("button", { name: `${next} 삭제` })).toHaveFocus());
  });

  it("카테고리마다 '부가세 공제 대상' 스위치가 있고 기본값을 보여줘요", async () => {
    renderScreen();
    await loaded();
    expect(
      screen.getByText("세금계산서나 카드 전표를 받는 지출은 부가세 공제 대상을 켜 주세요"),
    ).toBeInTheDocument();
    const checked = (name: string) =>
      screen.getByRole("switch", { name: `${name} 부가세 공제 대상` }).getAttribute("aria-checked");
    for (const name of ["재료비", "임대료", "공과금", "소모품"]) expect(checked(name)).toBe("true");
    for (const name of ["인건비", "기타"]) expect(checked(name)).toBe("false");
    expect(
      within(screen.getByRole("list", { name: "지출 카테고리 목록" })).getAllByText(
        "부가세 공제 대상",
      ),
    ).toHaveLength(6);
  });

  it("스위치를 누르면 바로 저장하고 성공 토스트는 없어요", async () => {
    const success = vi.spyOn(toast, "success");
    renderScreen();
    await loaded();
    const toggle = screen.getByRole("switch", { name: "인건비 부가세 공제 대상" });
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute("aria-checked", "true"));
    await waitFor(() =>
      expect(getDb().expenseCategories.find((c) => c.name === "인건비")?.vatDeductible).toBe(true),
    );
    await waitFor(() => expect(toggle).not.toHaveAttribute("aria-busy"));
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(success).not.toHaveBeenCalled();
    // 다른 행은 그대로예요
    expect(screen.getByRole("switch", { name: "기타 부가세 공제 대상" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
    await act(async () => undefined);
  });

  it("스위치 저장이 실패하면 원래 값으로 되돌리고 오류 토스트를 띄워요", async () => {
    const error = vi.spyOn(toast, "error");
    renderScreen();
    await loaded();
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.patch("*/api/v1/expense-categories/:id", async () => {
        await gate;
        return Response.json({ error: { code: "INTERNAL", message: "x" } }, { status: 500 });
      }),
    );
    const toggle = screen.getByRole("switch", { name: "재료비 부가세 공제 대상" });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    fireEvent.click(toggle);
    // 요청 중에는 새 값을 먼저 보여줘요
    await waitFor(() => expect(toggle).toHaveAttribute("aria-checked", "false"));
    release();
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith("문제가 생겼어요. 잠시 후 다시 시도해 주세요"),
    );
    await waitFor(() => expect(toggle).toHaveAttribute("aria-checked", "true"));
    expect(getDb().expenseCategories.find((c) => c.name === "재료비")?.vatDeductible).toBe(true);
  });

  it("저장 중에 이름 수정을 열었다 닫아도 스위치는 새 값을 유지해요", async () => {
    renderScreen();
    await loaded();
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.patch("*/api/v1/expense-categories/:id", async () => {
        await gate;
        return Response.json({ error: { code: "INTERNAL", message: "x" } }, { status: 500 });
      }),
    );
    const toggle = () => screen.getByRole("switch", { name: "인건비 부가세 공제 대상" });
    fireEvent.click(toggle());
    await waitFor(() => expect(toggle()).toHaveAttribute("aria-checked", "true"));
    fireEvent.click(screen.getByRole("button", { name: "인건비 이름 수정" }));
    fireEvent.click(screen.getByRole("button", { name: "인건비 이름 수정 취소" }));
    expect(toggle()).toHaveAttribute("aria-checked", "true");
    expect(toggle()).toHaveAttribute("aria-busy", "true");
    release();
    await waitFor(() => expect(toggle()).toHaveAttribute("aria-checked", "false"));
  });

  it("마지막 하나는 삭제 버튼이 aria-disabled이고 이유가 연결돼요", async () => {
    getDb().expenseCategories.splice(1);
    renderScreen();
    await loaded();
    const only = getDb().expenseCategories[0]?.name ?? "";
    const remove = screen.getByRole("button", { name: `${only} 삭제` });
    expect(remove).toHaveAttribute("aria-disabled", "true");
    expect(remove).toHaveAccessibleDescription("카테고리는 하나 이상 있어야 해요");
    fireEvent.click(remove);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(rowOf(only).getByRole("button", { name: `${only} 위로 이동` })).toBeDisabled();
    await act(async () => undefined);
  });
});
