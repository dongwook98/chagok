import { describe, expect, it } from "vitest";

import { LoginInputSchema, SessionSchema, SignupInputSchema, VAL } from "./index";

const signup = {
  email: "owner@example.com",
  password: "pass1234!",
  storeName: "민지네 카페",
  businessType: "cafe",
};

function firstMessage(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.error?.issues[0]?.message;
}

describe("LoginInputSchema", () => {
  it("이메일 앞뒤 공백을 지우고 통과해요", () => {
    const parsed = LoginInputSchema.parse({ email: "  owner@example.com ", password: "x" });
    expect(parsed.email).toBe("owner@example.com");
  });

  it("빈 이메일은 required, 형식이 틀리면 format", () => {
    expect(firstMessage(LoginInputSchema.safeParse({ email: " ", password: "x" }))).toBe(
      VAL.email.required,
    );
    expect(firstMessage(LoginInputSchema.safeParse({ email: "owner", password: "x" }))).toBe(
      VAL.email.format,
    );
  });

  it("로그인 비밀번호는 필수만 확인해요 (길이 규칙 없음)", () => {
    expect(LoginInputSchema.safeParse({ email: "a@b.co", password: "1" }).success).toBe(true);
    expect(firstMessage(LoginInputSchema.safeParse({ email: "a@b.co", password: "" }))).toBe(
      VAL.password.required,
    );
  });
});

describe("SignupInputSchema", () => {
  it("올바른 입력은 통과하고 매장 이름 공백을 지워요", () => {
    expect(SignupInputSchema.parse({ ...signup, storeName: " 민지네 카페 " }).storeName).toBe(
      "민지네 카페",
    );
  });

  it("비밀번호 8자 미만은 min", () => {
    expect(firstMessage(SignupInputSchema.safeParse({ ...signup, password: "1234567" }))).toBe(
      VAL.password.min,
    );
  });

  it("매장 이름: 공백만이면 required, 31자면 max", () => {
    expect(firstMessage(SignupInputSchema.safeParse({ ...signup, storeName: "  " }))).toBe(
      VAL.storeName.required,
    );
    expect(
      firstMessage(SignupInputSchema.safeParse({ ...signup, storeName: "가".repeat(31) })),
    ).toBe(VAL.storeName.max);
    expect(SignupInputSchema.safeParse({ ...signup, storeName: "가".repeat(30) }).success).toBe(
      true,
    );
  });

  it("업종이 없거나 목록 밖이면 required", () => {
    expect(firstMessage(SignupInputSchema.safeParse({ ...signup, businessType: undefined }))).toBe(
      VAL.businessType.required,
    );
    expect(firstMessage(SignupInputSchema.safeParse({ ...signup, businessType: "bar" }))).toBe(
      VAL.businessType.required,
    );
  });
});

describe("SessionSchema", () => {
  it("API-SPEC 3 예시 응답을 통과해요", () => {
    expect(
      SessionSchema.safeParse({
        user: { id: "u_1", email: "owner@example.com" },
        store: { id: "s_1", name: "민지네 카페", businessType: "cafe" },
        isDemo: false,
      }).success,
    ).toBe(true);
  });
});
