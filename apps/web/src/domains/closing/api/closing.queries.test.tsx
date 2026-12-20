import { useQuery } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ApiError } from "@/shared/api";
import { addDays, todayKst } from "@/shared/lib";
import { createQueryWrapper, setupMockApi } from "@/shared/test";

import { closingKeys, closingQueries, isDayClosedError } from "./closing.queries";

setupMockApi();

describe("closingKeys", () => {
  it("['closings', date] 모양이고 all이 prefix예요", () => {
    expect(closingKeys.status("2026-12-18")).toEqual(["closings", "2026-12-18"]);
    expect(closingKeys.status("2026-12-18").slice(0, 1)).toEqual(closingKeys.all);
  });
});

describe("closingQueries.status", () => {
  it("staleTime 5초: hydrate 직후엔 다시 받지 않고, 그 뒤엔 마운트마다 확인해요", () => {
    expect(closingQueries.status("2026-12-18").staleTime).toBe(5_000);
  });

  it("어제는 closed, 오늘은 open 미리보기를 읽어와요", async () => {
    const { wrapper } = createQueryWrapper();
    const closed = renderHook(() => useQuery(closingQueries.status(addDays(todayKst(), -1))), {
      wrapper,
    });
    await waitFor(() => expect(closed.result.current.data?.status).toBe("closed"));
    const open = renderHook(() => useQuery(closingQueries.status(todayKst())), { wrapper });
    await waitFor(() => expect(open.result.current.data?.status).toBe("open"));
    expect(open.result.current.data?.cashCounted).toBeNull();
  });
});

describe("isDayClosedError", () => {
  it("DAY_CLOSED ApiError만 true예요", () => {
    expect(isDayClosedError(new ApiError({ code: "DAY_CLOSED", message: "", status: 409 }))).toBe(
      true,
    );
    expect(isDayClosedError(new ApiError({ code: "CONFLICT", message: "", status: 409 }))).toBe(
      false,
    );
    expect(isDayClosedError(new Error("x"))).toBe(false);
  });
});
