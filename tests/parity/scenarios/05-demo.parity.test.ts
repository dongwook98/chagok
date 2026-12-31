// 둘러보기 동등성: 가입 없이 들어가 조회는 되고 쓰기는 DEMO_READ_ONLY로 막히는지 봐요.
// api는 `DEMO_ENABLED=1`로 띄운 서버(global-setup의 demo-api)예요. 목업은 항상 켜져 있어요.
// 목업 DB가 가입으로 비워지기 전(06-signup)에 돌아야 두 서버의 시드 매장이 같아요.
import { describe, it } from "vitest";

import { Parity } from "../src/harness";
import { injectDemoOrigins } from "../src/origins";
import { day, TODAY } from "./support";

const parity = new Parity(injectDemoOrigins());

describe("둘러보기", () => {
  it("POST /auth/demo — 데모 세션 (isDemo: true)과 쿠키", async () => {
    await parity.call({ method: "POST", path: "/auth/demo", auth: false, cookies: true });
    await parity.call({ method: "GET", path: "/auth/me" });
  });

  it("조회는 돼요", async () => {
    await parity.call({ method: "GET", path: "/dashboard" });
    await parity.call({ method: "GET", path: `/sales?from=${day(-6)}&to=${TODAY}` });
    await parity.call({ method: "GET", path: "/inventory-items" });
    await parity.call({ method: "GET", path: "/fixed-costs" });
    await parity.call({ method: "GET", path: "/store" });
  });

  it("쓰기는 403 DEMO_READ_ONLY예요 (매출·지출·재고·고정비·매장, 검증 오류보다 먼저)", async () => {
    await parity.call({
      method: "POST",
      path: "/sales",
      body: { businessDate: TODAY, card: 1_000, cash: 0, transfer: 0, delivery: 0 },
    });
    await parity.call({ method: "POST", path: "/sales", body: {} });
    await parity.call({ method: "DELETE", path: "/sales/unknown" });
    await parity.call({ method: "POST", path: "/expenses", body: {} });
    await parity.call({ method: "POST", path: "/inventory-items", body: {} });
    await parity.call({
      method: "POST",
      path: "/fixed-costs",
      body: { name: "인터넷", amount: 1_000 },
    });
    await parity.call({ method: "PATCH", path: "/fixed-costs/unknown", body: { amount: 1 } });
    await parity.call({ method: "DELETE", path: "/fixed-costs/unknown" });
    await parity.call({ method: "PATCH", path: "/store", body: { name: "바꾼 이름" } });
  });

  it("그래도 아무것도 바뀌지 않았어요", async () => {
    await parity.call({ method: "GET", path: "/dashboard" });
  });

  it("로그아웃은 돼요 → 세션이 끝나 /auth/me는 401", async () => {
    await parity.call({ method: "POST", path: "/auth/logout" });
    await parity.call({ method: "GET", path: "/auth/me" });
  });
});
