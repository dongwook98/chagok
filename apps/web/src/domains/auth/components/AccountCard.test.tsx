import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createQueryWrapper, setupMockApi } from "@/shared/test";

import { AccountCard } from "./AccountCard";

// 로그아웃은 `/login`으로 전체 이동(window.location.replace)해요. jsdom은 이동을 못 해서 location을 바꿔 끼워요
const replace = vi.fn();

setupMockApi();
beforeEach(() => vi.stubGlobal("location", { ...window.location, replace }));
afterEach(() => {
  replace.mockClear();
  vi.unstubAllGlobals();
});

describe("AccountCard", () => {
  it("h2 계정과 이메일, 로그아웃(secondary) 버튼을 보여줘요", async () => {
    const { wrapper } = createQueryWrapper();
    render(<AccountCard />, { wrapper });
    expect(screen.getByRole("heading", { level: 2, name: "계정" })).toBeInTheDocument();
    expect(await screen.findByText("owner@example.com")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "로그아웃" })).toBeEnabled();
  });

  it("로그아웃하면 확인 없이 캐시를 비우고 /login으로 가요", async () => {
    const { client, wrapper } = createQueryWrapper();
    client.setQueryData(["sales", "seeded"], { seeded: true });
    render(<AccountCard />, { wrapper });
    await screen.findByText("owner@example.com");
    fireEvent.click(screen.getByRole("button", { name: "로그아웃" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
    expect(client.getQueryData(["sales", "seeded"])).toBeUndefined();
  });
});
