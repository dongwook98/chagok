import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createQueryWrapper, setupMockApi } from "@/shared/test";

import { useQuickEntryStore } from "../model/quick-entry.store";
import { AppShell } from "./AppShell";

setupMockApi();

/** 헤더가 매장 이름을 조회해서 QueryClient가 필요해요 */
function renderShell(ui: ReactElement) {
  return render(ui, { wrapper: createQueryWrapper().wrapper });
}

const pathname = vi.hoisted(() => ({ current: "/dashboard" }));
const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  usePathname: () => pathname.current,
  useRouter: () => ({ replace }),
}));

beforeEach(() => {
  pathname.current = "/dashboard";
  replace.mockClear();
  useQuickEntryStore.getState().close();
});

describe("AppShell", () => {
  it("banner를 맨 위에 그려요", () => {
    renderShell(<AppShell banner={<p>안내 띠</p>}>본문</AppShell>);
    expect(screen.getByText("안내 띠")).toBeInTheDocument();
  });

  it("사이드바에 메뉴 6개를 보여주고 현재 메뉴에 aria-current를 달아요", () => {
    renderShell(<AppShell>본문</AppShell>);
    const nav = within(screen.getByRole("navigation", { name: "주 메뉴" }));
    expect(nav.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "대시보드",
      "매출",
      "지출",
      "재고",
      "마감",
      "설정",
    ]);
    expect(nav.getByRole("link", { name: "대시보드" })).toHaveAttribute("aria-current", "page");
    expect(nav.getByRole("link", { name: "매출" })).not.toHaveAttribute("aria-current");
  });

  it("하단 탭은 홈·기록·입력·재고·마감이고, 지출 화면에서는 기록 탭이 활성이에요", () => {
    pathname.current = "/expenses";
    renderShell(<AppShell>본문</AppShell>);
    const tabs = within(screen.getByRole("navigation", { name: "하단 메뉴" }));
    expect(tabs.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "홈",
      "기록",
      "재고",
      "마감",
    ]);
    expect(tabs.getByRole("button", { name: "입력" })).toBeInTheDocument();
    expect(tabs.getByRole("link", { name: "기록" })).toHaveAttribute("aria-current", "page");
    expect(tabs.getByRole("link", { name: "홈" })).not.toHaveAttribute("aria-current");
  });

  it("매출·지출 화면에만 매출|지출 전환을 보여주고, 현재 화면을 선택해 둬요", () => {
    const { unmount } = renderShell(<AppShell>본문</AppShell>);
    expect(screen.queryByRole("radiogroup", { name: "기록 종류" })).not.toBeInTheDocument();
    unmount();

    pathname.current = "/expenses";
    renderShell(<AppShell>본문</AppShell>);
    const group = within(screen.getByRole("radiogroup", { name: "기록 종류" }));
    expect(group.getByRole("radio", { name: "지출" })).toBeChecked();
    expect(group.getByRole("radio", { name: "매출" })).not.toBeChecked();
  });

  it("전환을 누르거나 화살표로 옮기면 그 화면으로 이동해요", () => {
    pathname.current = "/sales";
    renderShell(<AppShell>본문</AppShell>);
    const group = within(screen.getByRole("radiogroup", { name: "기록 종류" }));
    fireEvent.click(group.getByRole("radio", { name: "매출" }));
    expect(replace).not.toHaveBeenCalled(); // 이미 보고 있는 화면

    fireEvent.click(group.getByRole("radio", { name: "지출" }));
    expect(replace).toHaveBeenLastCalledWith("/expenses");

    replace.mockClear();
    fireEvent.keyDown(group.getByRole("radio", { name: "매출" }), { key: "ArrowRight" });
    expect(replace).toHaveBeenLastCalledWith("/expenses");
    expect(group.getByRole("radio", { name: "지출" })).toHaveFocus();
  });

  it("입력 버튼은 입력 시트 열림 상태를 켜요 (사이드바·하단 탭 모두)", () => {
    renderShell(<AppShell>본문</AppShell>);
    fireEvent.click(
      within(screen.getByRole("complementary")).getByRole("button", { name: "입력" }),
    );
    expect(useQuickEntryStore.getState().isOpen).toBe(true);
    useQuickEntryStore.getState().close();
    fireEvent.click(
      within(screen.getByRole("navigation", { name: "하단 메뉴" })).getByRole("button", {
        name: "입력",
      }),
    );
    expect(useQuickEntryStore.getState().isOpen).toBe(true);
  });

  it("오늘 날짜와 설정 링크, 본문을 보여줘요", () => {
    renderShell(<AppShell>본문</AppShell>);
    expect(screen.getAllByText(/^\d+월 \d+일 \([일월화수목금토]\)$/).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "설정" })).toHaveLength(2); // 사이드바 + 모바일 헤더 아이콘
    expect(screen.getByRole("main")).toHaveTextContent("본문");
  });
});
