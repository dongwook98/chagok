import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { AmountBarChart, type AmountBarDatum } from "./AmountBarChart";

beforeAll(() => {
  // jsdom에는 ResizeObserver가 없어요 (matchMedia는 vitest.setup.ts가 false로 고정). Recharts가 크기를 재도록 고정 크기를 알려줘요.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private callback: ResizeObserverCallback) {}
      observe(target: Element) {
        this.callback(
          [{ target, contentRect: { width: 360, height: 200 } } as ResizeObserverEntry],
          this as unknown as ResizeObserver,
        );
      }
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, value: 360 });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", { configurable: true, value: 200 });
});

const DATA: AmountBarDatum[] = [
  {
    id: "a",
    axisLabel: "12/16",
    value: 0,
    ariaLabel: "12월 16일 (수) 0원",
    tooltipTitle: "12월 16일 (수)",
  },
  {
    id: "b",
    axisLabel: "12/17",
    value: 300000,
    ariaLabel: "12월 17일 (목) 300,000원",
    tooltipTitle: "12월 17일 (목)",
  },
  {
    id: "c",
    axisLabel: "12/18",
    value: 482000,
    valueLabel: "48만",
    highlighted: true,
    ariaLabel: "12월 18일 (금) 482,000원",
    tooltipTitle: "12월 18일 (금)",
  },
];

describe("AmountBarChart", () => {
  it("막대마다 aria-label을 가지고, 0원인 날도 포함해요", () => {
    render(<AmountBarChart data={DATA} ariaLabel="매출 추이" height={200} />);
    expect(screen.getByRole("group", { name: "매출 추이" })).toBeInTheDocument();
    expect(screen.getAllByRole("img")).toHaveLength(3);
    expect(screen.getByRole("img", { name: "12월 16일 (수) 0원" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "12월 18일 (금) 482,000원" })).toBeInTheDocument();
  });

  it("오늘(마지막) 막대만 탭 순서에 들어가고, 오늘 값 라벨이 보여요", () => {
    render(<AmountBarChart data={DATA} ariaLabel="매출 추이" height={200} />);
    const bars = screen.getAllByRole("img");
    expect(bars.map((bar) => bar.getAttribute("tabindex"))).toEqual(["-1", "-1", "0"]);
    expect(screen.getByText("48만")).toBeInTheDocument();
  });

  it("← 키로 이전 막대에 포커스하고 툴팁을 보여줘요", () => {
    render(<AmountBarChart data={DATA} ariaLabel="매출 추이" height={200} />);
    const today = screen.getByRole("img", { name: "12월 18일 (금) 482,000원" });
    today.focus();
    fireEvent.keyDown(today, { key: "ArrowLeft" });
    const previous = screen.getByRole("img", { name: "12월 17일 (목) 300,000원" });
    expect(previous).toHaveFocus();
    expect(screen.getByText("12월 17일 (목)")).toBeInTheDocument();
    expect(screen.getByText("300,000원")).toBeInTheDocument();
  });

  it("호버하면 툴팁을 보여주고 벗어나면 숨겨요", () => {
    render(<AmountBarChart data={DATA} ariaLabel="매출 추이" height={200} />);
    const first = screen.getByRole("img", { name: "12월 16일 (수) 0원" });
    fireEvent.mouseEnter(first);
    expect(screen.getByText("12월 16일 (수)")).toBeInTheDocument();
    fireEvent.mouseLeave(first);
    expect(screen.queryByText("12월 16일 (수)")).not.toBeInTheDocument();
  });

  it("구간이 바뀌어 data가 새로 오면 탭 순서는 다시 오늘(마지막) 막대예요 (30일 → 7일, 7일 → 30일)", () => {
    function make(count: number): AmountBarDatum[] {
      return Array.from({ length: count }, (_, i) => ({
        id: `d${count}-${i}`,
        axisLabel: `${i}`,
        value: 1000 * (i + 1),
        ariaLabel: `${count}일 중 ${i + 1}번째`,
        tooltipTitle: `${i}`,
      }));
    }
    const d30 = make(30);
    const d7 = make(7);
    const { rerender } = render(<AmountBarChart data={d30} ariaLabel="매출 추이" height={200} />);
    const tabStops = () =>
      screen
        .getAllByRole("img")
        .flatMap((bar, i) => (bar.getAttribute("tabindex") === "0" ? [i] : []));
    expect(tabStops()).toEqual([29]);
    // 25번째 막대에 포커스한 뒤 7일로 줄여도 탭 정류장이 사라지지 않아요
    fireEvent.focus(screen.getAllByRole("img")[25] as HTMLElement);
    expect(tabStops()).toEqual([25]);
    rerender(<AmountBarChart data={d7} ariaLabel="매출 추이" height={200} />);
    expect(tabStops()).toEqual([6]);
    fireEvent.focus(screen.getAllByRole("img")[2] as HTMLElement);
    expect(tabStops()).toEqual([2]);
    rerender(<AmountBarChart data={d30} ariaLabel="매출 추이" height={200} />);
    expect(tabStops()).toEqual([29]);
  });
});
