import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { SESSION_COOKIE, SIGNED_OUT_SESSION } from "@/shared/config";

import { proxy } from "./proxy";

function run(path: string, session?: string) {
  const request = new NextRequest(`http://localhost:3000${path}`, {
    headers: session === undefined ? {} : { cookie: `${SESSION_COOKIE}=${session}` },
  });
  const response = proxy(request);
  return response.headers.get("location");
}

describe("proxy (인증 가드)", () => {
  it("로그인 상태: (app)은 통과, /login·/signup은 /dashboard로", () => {
    expect(run("/sales", "mock.a")).toBeNull();
    expect(run("/dashboard")).toBeNull(); // M1: 쿠키 없으면 로그인된 상태
    expect(run("/login", "mock.a")).toBe("http://localhost:3000/dashboard");
    expect(run("/signup")).toBe("http://localhost:3000/dashboard");
  });

  it("로그아웃 상태: (app)은 /login으로, /login·/signup은 통과", () => {
    expect(run("/settings", SIGNED_OUT_SESSION)).toBe("http://localhost:3000/login");
    expect(run("/", SIGNED_OUT_SESSION)).toBe("http://localhost:3000/login");
    expect(run("/login", SIGNED_OUT_SESSION)).toBeNull();
    expect(run("/signup", SIGNED_OUT_SESSION)).toBeNull();
  });

  it("세션이 끊겨 온 /login?expired는 쿠키가 남아 있어도 보여줘요 (루프 방지)", () => {
    expect(run("/login?expired=1", "stale-token")).toBeNull();
  });
});
