import { act, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BusinessDateProvider, useBusinessDate } from "./use-business-date";

afterEach(() => vi.useRealTimers());

describe("useBusinessDate", () => {
  it("KST 오늘을 줘요", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-18T14:59:00Z"));
    const { result } = renderHook(() => useBusinessDate());
    expect(result.current).toBe("2026-12-18");
  });

  it("자정이 지나면 타이머로 다음 날로 바뀌어요", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-18T14:59:00Z"));
    const { result } = renderHook(() => useBusinessDate());
    act(() => {
      vi.advanceTimersByTime(61_000);
    });
    expect(result.current).toBe("2026-12-19");
  });

  it("자정 뒤에 탭이 다시 보이면 바뀌어요 (타이머가 늦어진 경우)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-18T14:59:00Z"));
    const { result } = renderHook(() => useBusinessDate());
    vi.setSystemTime(new Date("2026-12-18T15:01:00Z"));
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(result.current).toBe("2026-12-19");
  });
});

describe("useBusinessDate (서버 날짜)", () => {
  it("서버 렌더·hydration 값은 클라이언트 시계가 아니라 서버가 내려준 날짜예요", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-18T15:01:00Z")); // 기기 시계는 이미 19일
    function Probe() {
      return <span>{useBusinessDate()}</span>;
    }
    const html = renderToString(
      <BusinessDateProvider date="2026-12-18">
        <Probe />
      </BusinessDateProvider>,
    );
    expect(html).toContain("2026-12-18");
  });

  it("hydration 뒤에는 클라이언트 시계의 오늘로 넘어가요", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-18T15:01:00Z"));
    const { result } = renderHook(() => useBusinessDate(), {
      wrapper: ({ children }) => (
        <BusinessDateProvider date="2026-12-18">{children}</BusinessDateProvider>
      ),
    });
    // 클라이언트 렌더는 getSnapshot(todayKst)을 써요
    expect(result.current).toBe("2026-12-19");
  });
});
