import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { AmountBarChart, type AmountBarDatum } from "./AmountBarChart";

beforeAll(() => {
  // jsdom에는 ResizeObserver·matchMedia가 없어요. Recharts가 크기를 재도록 고정 크기를 알려줘요.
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
});
