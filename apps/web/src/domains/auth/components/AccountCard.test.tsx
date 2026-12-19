import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createQueryWrapper, setupMockApi } from "@/shared/test";

import { AccountCard } from "./AccountCard";

const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

setupMockApi();
afterEach(() => replace.mockClear());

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
