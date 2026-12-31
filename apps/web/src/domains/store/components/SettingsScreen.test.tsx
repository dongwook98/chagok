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
    ).toEqual(["매장 정보", "지출 카테고리", "월 고정비"]);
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

describe("SettingsScreen · 월 고정비", () => {
  const card = () => within(screen.getByRole("region", { name: "월 고정비" }));
  const list = () => card().getByRole("list", { name: "월 고정비 목록" });

  async function loadedCosts() {
    renderScreen();
    await loaded();
    await card().findByRole("button", { name: "고정비 추가" });
  }

  /** PATCH·POST 본문을 모으면서 원래 핸들러로 이어가요 */
  function recordBodies(method: "post" | "patch", path: string) {
    const bodies: unknown[] = [];
    server.use(
      http[method](path, async ({ request }) => {
        bodies.push(await request.clone().json());
      }),
    );
    return bodies;
  }

  it("설명과 목록(이름·월 금액·수정·삭제 버튼)을 등록한 순서로 보여줘요", async () => {
    await loadedCosts();
    expect(
      screen.getByText(
        "매달 나가는 돈을 적어 주세요. 지출에 따로 적는 돈은 빼고 넣어 주세요. 두 번 빠져요",
      ),
    ).toBeInTheDocument();
    const rows = within(list()).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      "인터넷·전화44,000원",
      "화재보험30,000원",
      "포스기 대여33,000원",
    ]);
    expect(card().getByText("44,000원")).toHaveClass("num");
    expect(card().getByRole("button", { name: "화재보험 수정" })).toBeInTheDocument();
    expect(card().getByRole("button", { name: "화재보험 삭제" })).toBeInTheDocument();
  });

  it("고정비가 없으면 빈 상태와 추가 버튼을 보여줘요", async () => {
    getDb().fixedCosts.splice(0);
    await loadedCosts();
    expect(card().getByText("등록한 고정비가 없어요")).toBeInTheDocument();
    expect(card().queryByRole("list")).toBeNull();
    fireEvent.click(card().getByRole("button", { name: "고정비 추가" }));
    expect(card().queryByText("등록한 고정비가 없어요")).toBeNull();
    expect(card().getByLabelText("고정비 이름")).toHaveFocus();
  });

  it("불러오지 못하면 이 카드에서만 오류와 다시 시도를 보여주고, 다시 시도하면 불러와요", async () => {
    server.use(
      http.get("*/api/v1/fixed-costs", () =>
        Response.json({ error: { code: "INTERNAL", message: "x" } }, { status: 500 }),
      ),
    );
    renderScreen();
    await loaded();
    expect(await card().findByText("설정을 불러오지 못했어요")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "지출 카테고리 목록" })).toBeInTheDocument();
    server.resetHandlers();
    fireEvent.click(card().getByRole("button", { name: "다시 시도" }));
    expect(await card().findByText("인터넷·전화")).toBeInTheDocument();
  });

  it("추가: 이름에 포커스가 가고, 저장하면 토스트·목록 끝에 생기고 추가 버튼으로 포커스가 돌아와요", async () => {
    const success = vi.spyOn(toast, "success");
    await loadedCosts();
    fireEvent.click(card().getByRole("button", { name: "고정비 추가" }));
    expect(card().getByLabelText("고정비 이름")).toHaveFocus();
    fireEvent.change(card().getByLabelText("고정비 이름"), { target: { value: "  청소 용역 " } });
    fireEvent.change(card().getByLabelText("월 금액"), { target: { value: "55000" } });
    expect(card().getByLabelText("월 금액")).toHaveValue("55,000");
    fireEvent.click(card().getByRole("button", { name: "저장" }));
    await waitFor(() => expect(success).toHaveBeenCalledWith("고정비를 추가했어요"));
    expect(await within(list()).findByText("청소 용역")).toBeInTheDocument();
    expect(card().getByText("55,000원")).toBeInTheDocument();
    expect(getDb().fixedCosts.at(-1)).toMatchObject({ name: "청소 용역", amount: 55_000 });
    await waitFor(() => expect(card().getByRole("button", { name: "고정비 추가" })).toHaveFocus());
    expect(card().queryByLabelText("고정비 이름")).toBeNull();
  });

  it("추가: 이름·금액이 비면 필드 오류를 보여주고 요청하지 않아요", async () => {
    const bodies = recordBodies("post", "*/api/v1/fixed-costs");
    await loadedCosts();
    fireEvent.click(card().getByRole("button", { name: "고정비 추가" }));
    fireEvent.click(card().getByRole("button", { name: "저장" }));
    expect(card().getByLabelText("고정비 이름")).toHaveAccessibleDescription(
      "이름을 입력해 주세요",
    );
    expect(card().getByLabelText("고정비 이름")).toHaveAttribute("aria-invalid", "true");
    expect(card().getByLabelText("월 금액")).toHaveAccessibleDescription("금액은 0보다 커야 해요");
    fireEvent.change(card().getByLabelText("고정비 이름"), { target: { value: "가".repeat(21) } });
    fireEvent.change(card().getByLabelText("월 금액"), { target: { value: "1000" } });
    fireEvent.click(card().getByRole("button", { name: "저장" }));
    expect(card().getByLabelText("고정비 이름")).toHaveAccessibleDescription(
      "이름은 20자까지 쓸 수 있어요",
    );
    expect(bodies).toEqual([]);
    expect(getDb().fixedCosts).toHaveLength(3);
  });

  it("추가: 서버가 알려준 필드 오류는 그 필드에 보여주고 입력값은 지켜요", async () => {
    server.use(
      http.post("*/api/v1/fixed-costs", () =>
        Response.json(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: "서버 사유",
              details: [{ path: ["amount"], message: "서버가 거절한 금액이에요" }],
            },
          },
          { status: 400 },
        ),
      ),
    );
    await loadedCosts();
    fireEvent.click(card().getByRole("button", { name: "고정비 추가" }));
    fireEvent.change(card().getByLabelText("고정비 이름"), { target: { value: "청소 용역" } });
    fireEvent.change(card().getByLabelText("월 금액"), { target: { value: "55000" } });
    fireEvent.click(card().getByRole("button", { name: "저장" }));
    await waitFor(() =>
      expect(card().getByLabelText("월 금액")).toHaveAccessibleDescription(
        "서버가 거절한 금액이에요",
      ),
    );
    expect(card().getByLabelText("고정비 이름")).toHaveValue("청소 용역");
    expect(card().getByLabelText("월 금액")).toHaveValue("55,000");
    expect(getDb().fixedCosts).toHaveLength(3);
  });

  it("추가: 저장이 실패하면 폼 안에 알리고 입력값은 지켜요", async () => {
    server.use(
      http.post("*/api/v1/fixed-costs", () =>
        Response.json({ error: { code: "INTERNAL", message: "x" } }, { status: 500 }),
      ),
    );
    await loadedCosts();
    fireEvent.click(card().getByRole("button", { name: "고정비 추가" }));
    fireEvent.change(card().getByLabelText("고정비 이름"), { target: { value: "청소 용역" } });
    fireEvent.change(card().getByLabelText("월 금액"), { target: { value: "55000" } });
    fireEvent.click(card().getByRole("button", { name: "저장" }));
    expect(await card().findByRole("alert")).toHaveTextContent(
      "문제가 생겼어요. 잠시 후 다시 시도해 주세요",
    );
    expect(card().getByLabelText("고정비 이름")).toHaveValue("청소 용역");
    expect(card().getByLabelText("월 금액")).toHaveValue("55,000");
    expect(card().getByRole("button", { name: "저장" })).toBeEnabled();
  });

  it("저장을 연달아 눌러도 요청은 한 번만 가요", async () => {
    const bodies = recordBodies("post", "*/api/v1/fixed-costs");
    await loadedCosts();
    fireEvent.click(card().getByRole("button", { name: "고정비 추가" }));
    fireEvent.change(card().getByLabelText("고정비 이름"), { target: { value: "청소 용역" } });
    fireEvent.change(card().getByLabelText("월 금액"), { target: { value: "55000" } });
    const save = card().getByRole("button", { name: "저장" });
    fireEvent.click(save);
    fireEvent.click(save);
    fireEvent.submit(save.closest("form") as HTMLFormElement);
    await waitFor(() => expect(getDb().fixedCosts).toHaveLength(4));
    expect(bodies).toHaveLength(1);
    await act(async () => undefined);
  });

  it("저장 중에는 다른 폼이 열리지 않아요", async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.post("*/api/v1/fixed-costs", async () => {
        await gate;
        return Response.json({ error: { code: "INTERNAL", message: "x" } }, { status: 500 });
      }),
    );
    await loadedCosts();
    fireEvent.click(card().getByRole("button", { name: "고정비 추가" }));
    fireEvent.change(card().getByLabelText("고정비 이름"), { target: { value: "청소 용역" } });
    fireEvent.change(card().getByLabelText("월 금액"), { target: { value: "55000" } });
    fireEvent.click(card().getByRole("button", { name: "저장" }));
    await waitFor(() => expect(card().getByLabelText("고정비 이름")).toBeDisabled());
    fireEvent.click(card().getByRole("button", { name: "화재보험 수정" }));
    expect(card().getByLabelText("고정비 이름")).toHaveValue("청소 용역");
    fireEvent.click(card().getByRole("button", { name: "화재보험 삭제" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    release();
    await waitFor(() => expect(card().getByLabelText("고정비 이름")).toBeEnabled());
    expect(card().getByLabelText("고정비 이름")).toHaveValue("청소 용역");
    await waitFor(() => expect(card().getByRole("button", { name: "저장" })).toHaveFocus());
  });

  it("추가: Esc나 취소는 입력을 버리고 추가 버튼으로 포커스를 돌려요", async () => {
    await loadedCosts();
    fireEvent.click(card().getByRole("button", { name: "고정비 추가" }));
    fireEvent.change(card().getByLabelText("고정비 이름"), { target: { value: "청소 용역" } });
    fireEvent.keyDown(card().getByLabelText("고정비 이름"), { key: "Escape" });
    expect(card().queryByLabelText("고정비 이름")).toBeNull();
    await waitFor(() => expect(card().getByRole("button", { name: "고정비 추가" })).toHaveFocus());

    fireEvent.click(card().getByRole("button", { name: "고정비 추가" }));
    expect(card().getByLabelText("고정비 이름")).toHaveValue("");
    fireEvent.click(card().getByRole("button", { name: "취소" }));
    expect(card().queryByLabelText("고정비 이름")).toBeNull();
    expect(getDb().fixedCosts).toHaveLength(3);
  });

  it("수정: 이름에 포커스가 가고 현재 값이 채워져요. 바꾼 필드(금액)만 보내요", async () => {
    const success = vi.spyOn(toast, "success");
    const bodies = recordBodies("patch", "*/api/v1/fixed-costs/:id");
    await loadedCosts();
    fireEvent.click(card().getByRole("button", { name: "화재보험 수정" }));
    expect(card().getByLabelText("고정비 이름")).toHaveFocus();
    expect(card().getByLabelText("고정비 이름")).toHaveValue("화재보험");
    expect(card().getByLabelText("월 금액")).toHaveValue("30,000");
    fireEvent.change(card().getByLabelText("월 금액"), { target: { value: "35000" } });
    fireEvent.click(card().getByRole("button", { name: "저장" }));
    await waitFor(() => expect(success).toHaveBeenCalledWith("고정비를 수정했어요"));
    expect(bodies).toEqual([{ amount: 35_000 }]);
    expect(await card().findByText("35,000원")).toBeInTheDocument();
    expect(getDb().fixedCosts[1]).toMatchObject({ name: "화재보험", amount: 35_000 });
    await waitFor(() =>
      expect(card().getByRole("button", { name: "화재보험 수정" })).toHaveFocus(),
    );
  });

  it("수정: 이름만 바꾸면 이름만 보내요", async () => {
    const bodies = recordBodies("patch", "*/api/v1/fixed-costs/:id");
    await loadedCosts();
    fireEvent.click(card().getByRole("button", { name: "화재보험 수정" }));
    fireEvent.change(card().getByLabelText("고정비 이름"), { target: { value: " 상해보험 " } });
    fireEvent.click(card().getByRole("button", { name: "저장" }));
    expect(await card().findByText("상해보험")).toBeInTheDocument();
    expect(bodies).toEqual([{ name: "상해보험" }]);
    expect(getDb().fixedCosts[1]).toMatchObject({ name: "상해보험", amount: 30_000 });
  });

  it("수정: 바꾼 게 없으면 요청 없이 닫고 연필 버튼으로 포커스를 돌려요", async () => {
    const bodies = recordBodies("patch", "*/api/v1/fixed-costs/:id");
    await loadedCosts();
    fireEvent.click(card().getByRole("button", { name: "화재보험 수정" }));
    fireEvent.change(card().getByLabelText("고정비 이름"), { target: { value: " 화재보험 " } });
    fireEvent.click(card().getByRole("button", { name: "저장" }));
    expect(card().queryByLabelText("고정비 이름")).toBeNull();
    await waitFor(() =>
      expect(card().getByRole("button", { name: "화재보험 수정" })).toHaveFocus(),
    );
    expect(bodies).toEqual([]);
  });

  it("수정: 다른 기기에서 지운 항목이면 토스트로 알리고 목록에서 빼요", async () => {
    const error = vi.spyOn(toast, "error");
    await loadedCosts();
    fireEvent.click(card().getByRole("button", { name: "화재보험 수정" }));
    getDb().fixedCosts.splice(1, 1);
    fireEvent.change(card().getByLabelText("월 금액"), { target: { value: "35000" } });
    fireEvent.click(card().getByRole("button", { name: "저장" }));
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith("찾을 수 없어요. 이미 삭제됐을 수 있어요"),
    );
    await waitFor(() => expect(card().queryByText("화재보험")).toBeNull());
    expect(card().queryByLabelText("고정비 이름")).toBeNull();
    await waitFor(() =>
      expect(card().getByRole("button", { name: "포스기 대여 삭제" })).toHaveFocus(),
    );
  });

  it("다시 불러오기가 실패해도 목록과 입력 중인 값은 그대로예요", async () => {
    const client = renderScreen();
    await loaded();
    fireEvent.click(await card().findByRole("button", { name: "고정비 추가" }));
    fireEvent.change(card().getByLabelText("고정비 이름"), { target: { value: "청소 용역" } });
    server.use(
      http.get("*/api/v1/fixed-costs", () =>
        Response.json({ error: { code: "INTERNAL", message: "x" } }, { status: 500 }),
      ),
    );
    await act(() => client.invalidateQueries({ queryKey: ["fixed-costs"] }));
    expect(client.getQueryState(["fixed-costs"])?.status).toBe("error");
    expect(card().getByLabelText("고정비 이름")).toHaveValue("청소 용역");
    expect(card().getByText("화재보험")).toBeInTheDocument();
  });

  it("추가 폼을 연 채 마지막 행을 지우면 폼의 이름 입력으로 포커스가 가요", async () => {
    getDb().fixedCosts.splice(1);
    await loadedCosts();
    fireEvent.click(card().getByRole("button", { name: "고정비 추가" }));
    fireEvent.click(card().getByRole("button", { name: "인터넷·전화 삭제" }));
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", { name: "삭제" }),
    );
    await waitFor(() => expect(card().queryByText("인터넷·전화")).toBeNull());
    await waitFor(() => expect(card().getByLabelText("고정비 이름")).toHaveFocus());
  });

  it("수정: Esc는 취소하고 연필 버튼으로 포커스를 돌려요", async () => {
    await loadedCosts();
    fireEvent.click(card().getByRole("button", { name: "화재보험 수정" }));
    fireEvent.change(card().getByLabelText("월 금액"), { target: { value: "1" } });
    fireEvent.keyDown(card().getByLabelText("월 금액"), { key: "Escape" });
    expect(card().queryByLabelText("월 금액")).toBeNull();
    expect(card().getByText("30,000원")).toBeInTheDocument();
    await waitFor(() =>
      expect(card().getByRole("button", { name: "화재보험 수정" })).toHaveFocus(),
    );
  });

  it("수정: 금액을 0으로 두면 필드 오류, 저장이 실패하면 입력값을 지켜요", async () => {
    await loadedCosts();
    fireEvent.click(card().getByRole("button", { name: "화재보험 수정" }));
    fireEvent.change(card().getByLabelText("월 금액"), { target: { value: "" } });
    fireEvent.click(card().getByRole("button", { name: "저장" }));
    expect(card().getByLabelText("월 금액")).toHaveAccessibleDescription("금액은 0보다 커야 해요");

    server.use(
      http.patch("*/api/v1/fixed-costs/:id", () =>
        Response.json({ error: { code: "INTERNAL", message: "x" } }, { status: 500 }),
      ),
    );
    fireEvent.change(card().getByLabelText("고정비 이름"), { target: { value: "상해보험" } });
    fireEvent.change(card().getByLabelText("월 금액"), { target: { value: "41000" } });
    fireEvent.click(card().getByRole("button", { name: "저장" }));
    expect(await card().findByRole("alert")).toHaveTextContent(
      "문제가 생겼어요. 잠시 후 다시 시도해 주세요",
    );
    expect(card().getByLabelText("고정비 이름")).toHaveValue("상해보험");
    expect(card().getByLabelText("월 금액")).toHaveValue("41,000");
    expect(getDb().fixedCosts[1]).toMatchObject({ name: "화재보험", amount: 30_000 });
  });

  it("삭제는 확인(기본 포커스 취소)한 뒤에 지우고 다음 행의 삭제 버튼으로 포커스가 가요", async () => {
    const success = vi.spyOn(toast, "success");
    await loadedCosts();
    fireEvent.click(card().getByRole("button", { name: "인터넷·전화 삭제" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("인터넷·전화 고정비를 삭제할까요?")).toBeInTheDocument();
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "취소" })).toHaveFocus());
    fireEvent.click(within(dialog).getByRole("button", { name: "취소" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(getDb().fixedCosts).toHaveLength(3);

    fireEvent.click(card().getByRole("button", { name: "인터넷·전화 삭제" }));
    fireEvent.click(
      await within(await screen.findByRole("alertdialog")).findByRole("button", { name: "삭제" }),
    );
    await waitFor(() => expect(success).toHaveBeenCalledWith("고정비를 삭제했어요"));
    await waitFor(() => expect(card().queryByText("인터넷·전화")).toBeNull());
    expect(getDb().fixedCosts.map((cost) => cost.name)).toEqual(["화재보험", "포스기 대여"]);
    expect(getDb().archived.fixedCosts).toHaveLength(1);
    await waitFor(() =>
      expect(card().getByRole("button", { name: "화재보험 삭제" })).toHaveFocus(),
    );
  });

  it("마지막 행을 지우면 빈 상태가 되고 추가 버튼으로 포커스가 가요", async () => {
    getDb().fixedCosts.splice(1);
    await loadedCosts();
    fireEvent.click(card().getByRole("button", { name: "인터넷·전화 삭제" }));
    fireEvent.click(
      await within(await screen.findByRole("alertdialog")).findByRole("button", { name: "삭제" }),
    );
    expect(await card().findByText("등록한 고정비가 없어요")).toBeInTheDocument();
    await waitFor(() => expect(card().getByRole("button", { name: "고정비 추가" })).toHaveFocus());
  });

  it("좁은 화면에서는 금액 입력에 포커스하면 숫자 키패드가 열려요", async () => {
    stubWide(false);
    await loadedCosts();
    fireEvent.click(card().getByRole("button", { name: "고정비 추가" }));
    expect(card().queryByRole("group", { name: "숫자 키패드" })).toBeNull();
    fireEvent.focus(card().getByLabelText("월 금액"));
    const keypad = await card().findByRole("group", { name: "숫자 키패드" });
    fireEvent.click(within(keypad).getByRole("button", { name: "5" }));
    fireEvent.click(within(keypad).getByRole("button", { name: "0 두 개" }));
    expect(card().getByLabelText("월 금액")).toHaveValue("500");
    fireEvent.click(within(keypad).getByRole("button", { name: "지우기" }));
    fireEvent.click(within(keypad).getByRole("button", { name: "지우기" }));
    fireEvent.click(within(keypad).getByRole("button", { name: "지우기" }));
    expect(card().getByLabelText("월 금액")).toHaveValue("");
  });
});
