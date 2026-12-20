import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AUTH, ERR, VAL } from "@/shared/config";
import { createQueryWrapper, setupMockApi } from "@/shared/test";

import { authKeys } from "../api/auth.queries";
import { LoginScreen } from "./LoginScreen";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

const server = setupMockApi();
beforeEach(() => replace.mockReset());

function renderLogin() {
  const { client, wrapper: Wrapper } = createQueryWrapper();
  render(
    <Wrapper>
      <LoginScreen />
    </Wrapper>,
  );
  return { client };
}

const email = () => screen.getByLabelText(AUTH.field.email);
const password = () => screen.getByLabelText(AUTH.field.password);
const submit = () => fireEvent.click(screen.getByRole("button", { name: AUTH.login.submit }));

describe("LoginForm", () => {
  it("제목(h1)과 라벨이 연결된 입력, 가입 링크가 있어요", () => {
    renderLogin();
    expect(screen.getByRole("heading", { level: 1, name: AUTH.login.title })).toBeInTheDocument();
    expect(email()).toHaveAttribute("autocomplete", "email");
    expect(password()).toHaveAttribute("type", "password");
    expect(screen.getByRole("link", { name: AUTH.login.toSignup })).toHaveAttribute(
      "href",
      "/signup",
    );
  });

  it("빈 채로 제출하면 필드 오류를 보여주고 첫 오류(이메일)로 포커스해요", async () => {
    renderLogin();
    submit();
    expect(await screen.findByText(VAL.email.required)).toBeInTheDocument();
    expect(screen.getByText(VAL.password.required)).toBeInTheDocument();
    expect(email()).toHaveAttribute("aria-invalid", "true");
    expect(email()).toHaveFocus();
  });

  it("blur하면 형식을 검증해요", async () => {
    renderLogin();
    fireEvent.change(email(), { target: { value: "owner" } });
    fireEvent.blur(email());
    expect(await screen.findByText(VAL.email.format)).toBeInTheDocument();
  });

  it("비밀번호 보기 토글: aria-pressed와 라벨이 바뀌어요", () => {
    renderLogin();
    const toggle = screen.getByRole("button", { name: AUTH.showPassword });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(toggle);
    expect(password()).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: AUTH.hidePassword })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("성공하면 세션을 캐시에 넣고 /dashboard로 replace해요", async () => {
    const { client } = renderLogin();
    client.setQueryData(["sales"], "old");
    fireEvent.change(email(), { target: { value: "a@b.co" } });
    fireEvent.change(password(), { target: { value: "pass" } });
    submit();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/dashboard"));
    expect(client.getQueryData(["sales"])).toBeUndefined();
    expect(client.getQueryData(authKeys.me)).toMatchObject({ user: { email: "a@b.co" } });
  });

  it("로그인 실패: 상단 알림, 비밀번호만 비우고 비밀번호로 포커스", async () => {
    server.use(
      http.post("*/api/v1/auth/login", () =>
        HttpResponse.json({ error: { code: "UNAUTHORIZED", message: "x" } }, { status: 401 }),
      ),
    );
    renderLogin();
    fireEvent.change(email(), { target: { value: "a@b.co" } });
    fireEvent.change(password(), { target: { value: "pass" } });
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(ERR.LOGIN_FAILED);
    expect(email()).toHaveValue("a@b.co");
    expect(password()).toHaveValue("");
    expect(password()).toHaveFocus();
    expect(replace).not.toHaveBeenCalled();
  });

  it("서버 오류면 ERR.INTERNAL 알림", async () => {
    server.use(
      http.post("*/api/v1/auth/login", () =>
        HttpResponse.json({ error: { code: "INTERNAL", message: "x" } }, { status: 500 }),
      ),
    );
    renderLogin();
    fireEvent.change(email(), { target: { value: "a@b.co" } });
    fireEvent.change(password(), { target: { value: "pass" } });
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(ERR.INTERNAL);
  });
});

describe("DemoEntry (가입 없이 둘러보기)", () => {
  const demoButton = () => screen.getByRole("button", { name: AUTH.login.demo });

  it("로그인 버튼 아래에 secondary 버튼이 있어요", () => {
    renderLogin();
    const buttons = screen.getAllByRole("button").map((button) => button.textContent);
    expect(buttons.indexOf(AUTH.login.demo)).toBeGreaterThan(buttons.indexOf(AUTH.login.submit));
    expect(demoButton()).toBeEnabled();
  });

  it("누르면 데모 세션을 캐시에 넣고 /dashboard로 replace해요 (비밀번호 없이)", async () => {
    const { client } = renderLogin();
    client.setQueryData(["sales"], "old");
    fireEvent.click(demoButton());
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/dashboard"));
    expect(client.getQueryData(["sales"])).toBeUndefined();
    expect(client.getQueryData(authKeys.me)).toMatchObject({ isDemo: true });
  });

  it("서버가 둘러보기를 꺼 두면(404) 안내 알림을 보여주고 이동하지 않아요", async () => {
    server.use(
      http.post("*/api/v1/auth/demo", () =>
        HttpResponse.json({ error: { code: "NOT_FOUND", message: "x" } }, { status: 404 }),
      ),
    );
    renderLogin();
    fireEvent.click(demoButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(AUTH.login.demoUnavailable);
    expect(replace).not.toHaveBeenCalled();
    expect(demoButton()).toBeEnabled();
  });

  it("그 밖의 오류는 공통 문구예요", async () => {
    server.use(
      http.post("*/api/v1/auth/demo", () =>
        HttpResponse.json({ error: { code: "TOO_MANY_REQUESTS", message: "x" } }, { status: 429 }),
      ),
    );
    renderLogin();
    fireEvent.click(demoButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(ERR.TOO_MANY_REQUESTS);
  });
});
