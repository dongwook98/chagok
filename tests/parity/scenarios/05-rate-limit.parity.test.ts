// 로그인 시도 제한 동등성 (#73): 같은 이메일로 계속 틀리면 두 서버가 같은 순서로 401 → 429를 줘요.
// 두 서버 다 처음 보는 이메일이라 데모 계정·다른 시나리오의 로그인에는 영향이 없어요.
// (Retry-After 값은 요청 시각에 따라 1초쯤 달라질 수 있어서 비교하지 않아요. e2e·목업 테스트가 확인해요)
import { describe, it } from "vitest";

import { AUTH_ATTEMPT_POLICIES } from "@chagok/domain";

import { useParity } from "./support";

const parity = useParity();
// 목업은 이 비밀번호일 때만 로그인 실패, api는 없는 이메일이라 실패해요
const wrong = { email: `limited-${Date.now()}@example.com`, password: "wrong-password" };

describe("로그인 시도 제한", () => {
  it(`POST /auth/login — ${AUTH_ATTEMPT_POLICIES.loginPerAccount.limit}번 실패까지는 UNAUTHORIZED`, async () => {
    for (let i = 0; i < AUTH_ATTEMPT_POLICIES.loginPerAccount.limit; i += 1) {
      await parity.call({ method: "POST", path: "/auth/login", body: wrong, auth: false });
    }
  });

  it("POST /auth/login — 그다음은 TOO_MANY_REQUESTS (다른 비밀번호도)", async () => {
    await parity.call({ method: "POST", path: "/auth/login", body: wrong, auth: false });
    await parity.call({
      method: "POST",
      path: "/auth/login",
      body: { ...wrong, password: "another-password" },
      auth: false,
    });
  });
});
