import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEMO_ACCOUNT_EMAIL } from "@chagok/contracts";

import { AUTH } from "@/shared/config";
import { createQueryWrapper, setupMockApi } from "@/shared/test";

import { DemoBanner } from "./DemoBanner";

// 로그아웃은 전체 이동(window.location.replace)해요. jsdom은 이동을 못 해서 location을 바꿔 끼워요
const replace = vi.fn();

const server = setupMockApi();
beforeEach(() => vi.stubGlobal("location", { ...window.location, replace }));
afterEach(() => {
  replace.mockClear();
  vi.unstubAllGlobals();
});

function meAs(isDemo: boolean) {
  server.use(
    http.get("*/api/v1/auth/me", () =>
      HttpResponse.json({
        user: { id: "u_1", email: isDemo ? DEMO_ACCOUNT_EMAIL : "owner@example.com" },
        store: { id: "s_1", name: "민지네 카페", businessType: "cafe" },
        isDemo,
      }),
    ),
  );
}

function renderBanner() {
  const { wrapper } = createQueryWrapper();
  return render(<DemoBanner />, { wrapper });
}

describe("DemoBanner", () => {
  it("둘러보기 세션이면 안내 문구와 가입하기 버튼을 보여줘요", async () => {
    meAs(true);
    renderBanner();
    expect(await screen.findByText(AUTH.demoBanner.text)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: AUTH.demoBanner.signup })).toBeEnabled();
  });

  it("일반 계정이면 아무것도 그리지 않아요", async () => {
    meAs(false);
    const { container } = renderBanner();
    await waitFor(() => expect(container).toBeEmptyDOMElement());
    expect(screen.queryByText(AUTH.demoBanner.text)).not.toBeInTheDocument();
  });

  it("가입하기를 누르면 로그아웃하고 /signup으로 가요", async () => {
    meAs(true);
    renderBanner();
    fireEvent.click(await screen.findByRole("button", { name: AUTH.demoBanner.signup }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/signup"));
  });
});
