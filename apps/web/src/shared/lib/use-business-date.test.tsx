import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useBusinessDate } from "./use-business-date";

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
