import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AUTH, ERR, VAL } from "@/shared/config";
import { getDb } from "@/shared/mocks";
import { createQueryWrapper, setupMockApi } from "@/shared/test";

import { SignupScreen } from "./SignupScreen";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

setupMockApi();
beforeEach(() => replace.mockReset());

function renderSignup() {
  const { wrapper: Wrapper } = createQueryWrapper();
  render(
    <Wrapper>
      <SignupScreen />
    </Wrapper>,
  );
}

const field = (label: string) => screen.getByLabelText(label);
const radio = (name: string) => screen.getByRole("radio", { name });
const submit = () => fireEvent.click(screen.getByRole("button", { name: AUTH.signup.submit }));

function fill(email = "new@example.com") {
  fireEvent.change(field(AUTH.field.email), { target: { value: email } });
  fireEvent.change(field(AUTH.field.password), { target: { value: "pass1234!" } });
  fireEvent.change(field(AUTH.field.storeName), { target: { value: "민지네 카페" } });
  fireEvent.click(radio("디저트"));
}

describe("SignupForm", () => {
  it("업종은 radiogroup이고 화살표로 옮기면 선택돼요", () => {
    renderSignup();
    const group = screen.getByRole("radiogroup", { name: AUTH.field.businessType });
    expect(group).toBeInTheDocument();
    expect(radio("카페")).toHaveAttribute("tabindex", "0");
    expect(radio("디저트")).toHaveAttribute("tabindex", "-1");
    fireEvent.keyDown(radio("카페"), { key: "ArrowRight" });
    expect(radio("디저트")).toHaveAttribute("aria-checked", "true");
    expect(radio("디저트")).toHaveFocus();
    fireEvent.keyDown(radio("디저트"), { key: "ArrowLeft" });
    fireEvent.keyDown(radio("카페"), { key: "ArrowLeft" });
    expect(radio("기타")).toHaveAttribute("aria-checked", "true");
  });

  it("빈 채로 제출하면 모든 필드 오류, 첫 오류(이메일)로 포커스", async () => {
    renderSignup();
    submit();
    expect(await screen.findByText(VAL.email.required)).toBeInTheDocument();
    expect(screen.getByText(VAL.password.required)).toBeInTheDocument();
    expect(screen.getByText(VAL.storeName.required)).toBeInTheDocument();
    expect(screen.getByText(VAL.businessType.required)).toBeInTheDocument();
    expect(field(AUTH.field.email)).toHaveFocus();
  });

  it("업종만 빠지면 업종 칩으로 포커스해요", async () => {
    renderSignup();
    fireEvent.change(field(AUTH.field.email), { target: { value: "a@b.co" } });
    fireEvent.change(field(AUTH.field.password), { target: { value: "pass1234!" } });
    fireEvent.change(field(AUTH.field.storeName), { target: { value: "가게" } });
    submit();
    expect(await screen.findByText(VAL.businessType.required)).toBeInTheDocument();
    expect(radio("카페")).toHaveFocus();
  });

  it("비밀번호 8자 미만, 매장 이름 31자는 오류", async () => {
    renderSignup();
    fill();
    fireEvent.change(field(AUTH.field.password), { target: { value: "1234567" } });
    fireEvent.change(field(AUTH.field.storeName), { target: { value: "가".repeat(31) } });
    submit();
    expect(await screen.findByText(VAL.password.min)).toBeInTheDocument();
    expect(screen.getByText(VAL.storeName.max)).toBeInTheDocument();
  });

  it("성공하면 새 매장으로 바뀌고 /dashboard로 replace해요", async () => {
    renderSignup();
    fill();
    submit();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/dashboard"));
    expect(getDb().store).toMatchObject({ name: "민지네 카페", businessType: "dessert" });
  });

  it("이메일 중복이면 이메일 필드 오류로 보여주고 포커스해요", async () => {
    renderSignup();
    fill("taken@example.com");
    submit();
    expect(await screen.findByText(ERR.CONFLICT_EMAIL)).toBeInTheDocument();
    expect(field(AUTH.field.email)).toHaveFocus();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});
