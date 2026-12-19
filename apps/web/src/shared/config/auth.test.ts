import { afterEach, describe, expect, it, vi } from "vitest";

import { isSignedIn, SIGNED_OUT_SESSION } from "./auth";

afterEach(() => vi.unstubAllEnvs());

describe("isSignedIn", () => {
  it("M1 기본값: 쿠키가 없으면 로그인된 상태, 로그아웃 값이면 아니에요", () => {
    expect(isSignedIn(undefined)).toBe(true);
    expect(isSignedIn("")).toBe(true);
    expect(isSignedIn("mock.a%40b.co")).toBe(true);
    expect(isSignedIn(SIGNED_OUT_SESSION)).toBe(false);
  });

  it("AUTH_REQUIRE_SESSION=1이면 쿠키가 없을 때 로그아웃 상태예요 (M2)", () => {
    vi.stubEnv("AUTH_REQUIRE_SESSION", "1");
    expect(isSignedIn(undefined)).toBe(false);
    expect(isSignedIn("token")).toBe(true);
  });

  it("프로덕션은 기본이 로그인 필요(fail-closed), AUTH_DEMO_SESSION=1이면 데모 세션", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(isSignedIn(undefined)).toBe(false);
    vi.stubEnv("AUTH_DEMO_SESSION", "1");
    expect(isSignedIn(undefined)).toBe(true);
  });
});
