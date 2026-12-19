import { afterAll, beforeAll } from "vitest";

import { addDays, todayKst } from "@chagok/domain";

import { Parity } from "../src/harness";
import { injectOrigins } from "../src/origins";

/** 시드의 날짜 구성 (packages/domain/src/seed.ts): 오늘은 마감 전, 어제는 마감, 6일 전은 다시 연 날, 14일 전은 마감을 깜빡한 날, 3일 전은 매출 없는 날 */
export const TODAY = todayKst();
export const day = (offset: number) => addDays(TODAY, offset);
export const CLOSED_DAY = day(-1);
export const REOPENED_DAY = day(-6);
export const UNCLOSED_DAY = day(-14);
export const NO_SALES_DAY = day(-3);
/** 시드보다 훨씬 오래된 날 (기록 없음) */
export const EMPTY_DAY = day(-200);

export const DEMO_LOGIN = { email: "demo@chagok.app", password: "chagok1234" };

/** 목업에서 로그인은 형식만 맞으면 성공이라 같은 데모 계정으로 두 서버에 로그인해요 */
export async function login(parity: Parity) {
  return parity.call({ method: "POST", path: "/auth/login", body: DEMO_LOGIN, cookies: true });
}

/** 파일마다 두 서버에 로그인한 Parity를 만들고, 끝나면 비교한 요청 수와 허용 목록 사용을 보여줘요 */
export function useParity(): Parity {
  const parity = new Parity(injectOrigins());
  beforeAll(async () => {
    await login(parity);
  });
  afterAll(() => {
    const used = parity.allowances.map(({ allowance, request }) => `${allowance.id} (${request})`);
    console.log(
      `[parity] 비교한 요청 ${parity.compared}쌍${used.length ? `, 허용된 차이 ${used.length}건: ${used.join(", ")}` : ""}`,
    );
  });
  return parity;
}
