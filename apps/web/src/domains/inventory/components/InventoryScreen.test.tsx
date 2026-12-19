import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EMPTY, STOCK } from "@/shared/config";
import { getDb, setMockScenario } from "@/shared/mocks";
import { createQueryWrapper, setupMockApi } from "@/shared/test";

import { InventoryScreen } from "./InventoryScreen";

const navigation = vi.hoisted(() => ({
  params: new URLSearchParams(),
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: navigation.replace }),
  usePathname: () => "/inventory",
  useSearchParams: () => navigation.params,
}));

const server = setupMockApi();

beforeEach(() => {
  navigation.params = new URLSearchParams();
  navigation.replace.mockReset();
});

function renderScreen() {
  const { wrapper: Wrapper } = createQueryWrapper();
  render(
    <Wrapper>
      <InventoryScreen />
    </Wrapper>,
  );
}

const rowNames = () =>
  within(screen.getByRole("list", { name: STOCK.title }))
    .getAllByRole("listitem")
    .map((row) => row.querySelector(".text-body-strong")?.textContent);

describe("InventoryScreen", () => {
  it("요약 숫자와 부족 먼저·이름순 목록을 보여줘요", async () => {
    renderScreen();
    expect(await screen.findByText("4개")).toBeInTheDocument();
    expect(screen.getByText(STOCK.summaryTotal(8))).toBeInTheDocument();
    expect(rowNames()).toEqual([
      "우유",
      "원두",
      "일회용 컵",
      "휘핑크림",
      "밀가루",
      "버터",
      "설탕",
      "시럽",
    ]);
  });

  it("?filter=lowStock이면 재고 부족 품목만 보여주고, 전체를 누르면 주소를 바꿔요", async () => {
    navigation.params = new URLSearchParams("filter=lowStock");
    renderScreen();
    await screen.findByText("4개");
    expect(rowNames()).toEqual(["우유", "원두", "일회용 컵", "휘핑크림"]);
    expect(screen.getByRole("radio", { name: STOCK.filter.lowStock })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    fireEvent.click(screen.getByRole("radio", { name: STOCK.filter.all }));
    expect(navigation.replace).toHaveBeenCalledWith("/inventory", { scroll: false });
  });

  it("[+]는 응답 전에 수량을 바꾸고 서버에도 저장해요", async () => {
    renderScreen();
    const plus = await screen.findByRole("button", { name: STOCK.stepper.increase("우유", "L") });
    fireEvent.click(plus);
    expect(
      await screen.findByRole("button", { name: STOCK.stepper.adjust("우유", "3L") }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(getDb().inventoryItems.find((item) => item.name === "우유")?.quantity).toBe(3),
    );
  });

  it("수량이 1보다 적으면 [−]는 aria-disabled이고 눌러도 요청하지 않아요", async () => {
    let requests = 0;
    server.events.on("request:start", ({ request }) => {
      if (request.method === "POST") requests += 1;
    });
    renderScreen();
    const minus = await screen.findByRole("button", {
      name: STOCK.stepper.decrease("휘핑크림", "L"),
    });
    expect(minus).toHaveAttribute("aria-disabled", "true");
    expect(minus).toHaveAccessibleDescription(STOCK.stepper.cannotDecrease);
    fireEvent.click(minus);
    await act(async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });
    expect(requests).toBe(0);
    server.events.removeAllListeners();
  });

  it("부족 필터에서 부족이 풀린 품목도 방금 조정했으면 남아 있어요", async () => {
    navigation.params = new URLSearchParams("filter=lowStock");
    renderScreen();
    const plus = await screen.findByRole("button", {
      name: STOCK.stepper.increase("휘핑크림", "L"),
    });
    fireEvent.click(plus); // 0.8 → 1.8L, 최소 1L 이상
    expect(
      await screen.findByRole("button", { name: STOCK.stepper.adjust("휘핑크림", "1.8L") }),
    ).toBeInTheDocument();
    expect(await screen.findByText("3개")).toBeInTheDocument();
  });

  it("필터를 바꿨다 돌아오면 부족이 풀린 품목은 더 이상 남지 않아요", async () => {
    navigation.params = new URLSearchParams("filter=lowStock");
    const { wrapper: Wrapper } = createQueryWrapper();
    const view = render(
      <Wrapper>
        <InventoryScreen />
      </Wrapper>,
    );
    fireEvent.click(
      await screen.findByRole("button", { name: STOCK.stepper.increase("휘핑크림", "L") }),
    );
    await screen.findByText("3개");
    for (const params of ["", "filter=lowStock"]) {
      navigation.params = new URLSearchParams(params);
      view.rerender(
        <Wrapper>
          <InventoryScreen />
        </Wrapper>,
      );
    }
    expect(rowNames()).toEqual(["우유", "원두", "일회용 컵"]);
  });

  it("최대 수량이면 [+]는 aria-disabled예요", async () => {
    server.use(
      http.get("*/api/v1/inventory-items", () =>
        HttpResponse.json({
          items: [
            {
              id: "i_1",
              name: "컵",
              unit: "ea",
              quantity: 99_999_999.5,
              minQuantity: 5,
              isLow: false,
              updatedAt: "2026-12-18T03:00:00.000Z",
            },
          ],
        }),
      ),
    );
    renderScreen();
    const plus = await screen.findByRole("button", { name: STOCK.stepper.increase("컵", "개") });
    expect(plus).toHaveAttribute("aria-disabled", "true");
    expect(plus).toHaveAccessibleDescription("수량이 너무 커요");
  });

  it("품목이 없으면 빈 상태와 품목 추가 버튼을 보여줘요", async () => {
    setMockScenario("empty");
    renderScreen();
    expect(await screen.findByText(EMPTY.inventory.title)).toBeInTheDocument();
    const [, emptyAction] = screen.getAllByRole("button", { name: "품목 추가" });
    if (!emptyAction) throw new Error("빈 상태 버튼이 없어요");
    fireEvent.click(emptyAction);
    expect(await screen.findByRole("dialog", { name: STOCK.item.createTitle })).toBeInTheDocument();
  });

  it("부족 품목이 없으면 부족 필터의 빈 상태를 보여줘요", async () => {
    server.use(
      http.get("*/api/v1/inventory-items", () =>
        HttpResponse.json({
          items: [
            {
              id: "i_1",
              name: "우유",
              unit: "L",
              quantity: 9,
              minQuantity: 5,
              isLow: false,
              updatedAt: "2026-12-18T03:00:00.000Z",
            },
          ],
        }),
      ),
    );
    navigation.params = new URLSearchParams("filter=lowStock");
    renderScreen();
    expect(await screen.findByText(EMPTY.inventoryLowStock.title)).toBeInTheDocument();
    expect(screen.getByText("0개")).toBeInTheDocument();
  });

  it("불러오지 못하면 오류와 다시 시도를 보여줘요", async () => {
    setMockScenario("error");
    renderScreen();
    expect(await screen.findByRole("alert")).toHaveTextContent(STOCK.loadError);
    expect(screen.getByRole("button", { name: "다시 시도" })).toBeInTheDocument();
  });

  it("품목을 추가하면 시트가 닫히고 목록에 생겨요", async () => {
    renderScreen();
    await screen.findByText("4개");
    fireEvent.click(screen.getByRole("button", { name: "품목 추가" }));
    const dialog = await screen.findByRole("dialog", { name: STOCK.item.createTitle });
    fireEvent.change(within(dialog).getByLabelText(STOCK.item.name), {
      target: { value: "두유" },
    });
    fireEvent.click(within(dialog).getByRole("radio", { name: "L" }));
    fireEvent.change(within(dialog).getByLabelText(STOCK.item.quantity), {
      target: { value: "3" },
    });
    fireEvent.change(within(dialog).getByLabelText(STOCK.item.minQuantity), {
      target: { value: "5" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "저장" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(
      await screen.findByRole("button", { name: STOCK.stepper.adjust("두유", "3L") }),
    ).toBeInTheDocument();
    expect(await screen.findByText("5개")).toBeInTheDocument();
  });

  it("품목 추가는 빈 이름·수량을 필드 오류로 알려요", async () => {
    renderScreen();
    await screen.findByText("4개");
    fireEvent.click(screen.getByRole("button", { name: "품목 추가" }));
    const dialog = await screen.findByRole("dialog", { name: STOCK.item.createTitle });
    fireEvent.click(within(dialog).getByRole("button", { name: "저장" }));
    expect(await within(dialog).findByText("품목 이름을 입력해 주세요")).toBeInTheDocument();
    expect(within(dialog).getByLabelText(STOCK.item.name)).toHaveAttribute("aria-invalid", "true");
  });

  it("품목을 수정하면 목록에 반영돼요 (편집에는 현재 수량 필드가 없어요)", async () => {
    renderScreen();
    fireEvent.click(await screen.findByRole("button", { name: /^버터\s*최소/ }));
    const dialog = await screen.findByRole("dialog", { name: STOCK.item.editTitle });
    expect(within(dialog).queryByLabelText(STOCK.item.quantity)).not.toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(STOCK.item.name), {
      target: { value: "무염버터" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "저장" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await screen.findByRole("button", { name: /^무염버터\s*최소/ })).toBeInTheDocument();
  });

  it("삭제는 확인한 뒤 보관하고 목록에서 빼요", async () => {
    renderScreen();
    fireEvent.click(await screen.findByRole("button", { name: /^버터\s*최소/ }));
    const dialog = await screen.findByRole("dialog", { name: STOCK.item.editTitle });
    fireEvent.click(within(dialog).getByRole("button", { name: "삭제" }));
    const confirm = await screen.findByRole("alertdialog", { name: "버터 품목을 삭제할까요?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "삭제" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /^버터\s*최소/ })).not.toBeInTheDocument(),
    );
  });

  it("수량을 누르면 재고 조정 시트가 그 품목으로 바로 열려요", async () => {
    renderScreen();
    fireEvent.click(
      await screen.findByRole("button", { name: STOCK.stepper.adjust("우유", "2L") }),
    );
    const dialog = await screen.findByRole("dialog", { name: "재고 조정" });
    expect(within(dialog).getByText(STOCK.current("2L"))).toBeInTheDocument();
    expect(within(dialog).queryByLabelText(STOCK.picker.label)).not.toBeInTheDocument();
  });
});
