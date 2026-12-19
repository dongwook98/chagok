import { describe, expect, it } from "vitest";

import { hashSessionToken, newSessionToken, readSessionToken } from "./session";

describe("session helpers", () => {
  it("토큰은 매번 다른 base64url 43자고 해시는 sha256 hex예요", () => {
    const a = newSessionToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(newSessionToken());
    expect(hashSessionToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSessionToken(a)).not.toContain(a);
  });

  it("Cookie 헤더에서 세션 값만 읽어요", () => {
    expect(readSessionToken("a=1; chagok_session=tok; b=2")).toBe("tok");
    expect(readSessionToken("chagok_session=")).toBeUndefined();
    expect(readSessionToken("other=1")).toBeUndefined();
    expect(readSessionToken(undefined)).toBeUndefined();
  });
});
