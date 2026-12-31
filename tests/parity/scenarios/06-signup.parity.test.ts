// 가입 동등성: 새 매장(빈 상태 + 기본 카테고리 6개)이 두 서버에서 같은 모습인지 봐요.
// 가입은 IP당 시도 한도(AUTH_ATTEMPT_POLICIES.signupPerIp) 안에서만 해요. 두 서버가 같은 수를 세요.
// 목업은 가입하면 DB를 통째로 빈 상태로 바꿔요(시나리오 `empty`). 그래서 06부터는 빈 목업 DB에서 돌고,
// 시드에 기대는 시나리오는 이름이 06보다 앞에 와야 해요 (07-insights도 가입부터 해요).
import { describe, it } from "vitest";

import { ALLOWED_DIFFERENCES } from "../src/allowlist";
import { Parity } from "../src/harness";
import { injectOrigins } from "../src/origins";
import { day, TODAY } from "./support";

// 새 매장에는 시드 id가 없어요. 목업의 `c_1`·`sl_1`도 api의 cuid도 똑같이 "새 id"로 번호를 매겨요
const parity = new Parity(injectOrigins(), new Set());
const email = `parity-${Date.now()}@example.com`;
const password = "parity1234";

describe("가입", () => {
  it("POST /auth/signup — 새 매장", async () => {
    await parity.call({
      method: "POST",
      path: "/auth/signup",
      body: { email, password, storeName: "  새 가게  ", businessType: "dessert" },
      auth: false,
      cookies: true,
    });
  });

  it("가입 직후 세션과 매장", async () => {
    await parity.call({ method: "GET", path: "/auth/me" });
    await parity.call({ method: "GET", path: "/store" });
  });
});

describe("빈 매장 조회", () => {
  it("대시보드·마감·목록·카테고리·재고·운영 기록", async () => {
    await parity.call({ method: "GET", path: "/dashboard" });
    await parity.call({ method: "GET", path: "/dashboard?range=30" });
    await parity.call({ method: "GET", path: `/sales?from=${day(-29)}&to=${TODAY}` });
    await parity.call({ method: "GET", path: `/sales/summary?date=${TODAY}` });
    await parity.call({ method: "GET", path: `/expenses?from=${day(-29)}&to=${TODAY}` });
    await parity.call({
      method: "GET",
      path: "/expense-categories",
      capture: { cat1: "items.0.id" },
    });
    await parity.call({ method: "GET", path: "/fixed-costs" });
    await parity.call({ method: "GET", path: "/inventory-items" });
    await parity.call({ method: "GET", path: "/inventory-items?lowStock=true" });
    await parity.call({ method: "GET", path: `/closings/${TODAY}` });
    await parity.call({ method: "GET", path: "/activities" });
  });
});

describe("빈 매장에서 첫 입력", () => {
  it("매출·지출 → 대시보드 → 마감 → 운영 기록", async () => {
    await parity.call({
      method: "POST",
      path: "/sales",
      body: { businessDate: TODAY, card: 10_000, cash: 2_000, transfer: 0, delivery: 0 },
    });
    await parity.call({
      method: "POST",
      path: "/expenses",
      body: { businessDate: TODAY, categoryId: "{cat1}", amount: 3_000 },
    });
    await parity.call({ method: "GET", path: "/dashboard" });
    await parity.call({ method: "GET", path: `/closings/${TODAY}` });
    await parity.call({
      method: "POST",
      path: `/closings/${TODAY}`,
      body: { startingCash: 0, cashCounted: 2_000 },
    });
    await parity.call({ method: "GET", path: "/dashboard" });
    await parity.call({ method: "GET", path: "/activities" });
  });
});

describe("로그아웃·로그인", () => {
  it("POST /auth/logout → /auth/me는 401 → 가입한 계정으로 다시 로그인", async () => {
    await parity.call({ method: "POST", path: "/auth/logout" });
    await parity.call({ method: "GET", path: "/auth/me" });
    await parity.call({
      method: "POST",
      path: "/auth/login",
      body: { email, password },
      auth: false,
      cookies: true,
    });
    await parity.call({ method: "GET", path: "/auth/me" });
  });
});

// 마지막에: 목업은 이 가입이 성공해서 매장을 새로 바꿔요
describe("데모 이메일로 가입", () => {
  it("POST /auth/signup — 둘러보기 계정 이메일은 CONFLICT (대소문자 무시)", async () => {
    for (const demoEmail of ["demo@chagok.app", "Demo@Chagok.app"]) {
      await parity.call({
        method: "POST",
        path: "/auth/signup",
        body: { email: demoEmail, password, storeName: "내 가게", businessType: "cafe" },
        auth: false,
      });
    }
  });
});

describe("중복 가입", () => {
  it("같은 이메일로 또 가입하면 CONFLICT (목업은 가입한 사용자를 기억하지 않아요)", async () => {
    await parity.call({
      method: "POST",
      path: "/auth/signup",
      body: { email, password, storeName: "또 가게", businessType: "cafe" },
      auth: false,
      allow: ALLOWED_DIFFERENCES.duplicateSignup,
    });
  });
});
