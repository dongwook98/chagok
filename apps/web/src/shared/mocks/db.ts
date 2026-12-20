import type { MockScenario } from "@chagok/contracts";
import { AuthAttemptLimiter, createEmptyDb, createSeedDb, type SeedData } from "@chagok/domain";

/** 메모리 목업 DB. 모양은 domain의 `SeedData`(contracts 응답 타입 그대로)예요 */
export type MockDb = SeedData;

type MockState = { scenario: MockScenario; db: MockDb };

let state: MockState | undefined;

/**
 * 로그인·가입 시도 제한 (api와 같은 `@chagok/domain` 규칙). 가입이 시나리오를 바꿔도 기록은 남아요.
 * 목업은 클라이언트 IP를 몰라서(브라우저 MSW) 모든 요청을 IP 하나로 봐요.
 */
let authAttempts = new AuthAttemptLimiter();

export const MOCK_CLIENT_IP = "mock";

export function getAuthAttempts(): AuthAttemptLimiter {
  return authAttempts;
}

function ensureState(): MockState {
  state ??= { scenario: "default", db: createSeedDb(new Date()) };
  return state;
}

/** 현재 목업 DB. 처음 부르는 순간(서버 시작 직후) 그때의 KST 오늘 기준으로 시드해요 */
export function getDb(): MockDb {
  return ensureState().db;
}

export function getScenario(): MockScenario {
  return ensureState().scenario;
}

/** 시드 데이터로 되돌리고 시나리오도 `default`로 해요. 로그인·가입 시도 기록도 비워요 */
export function resetMockDb(now: Date = new Date()): void {
  state = { scenario: "default", db: createSeedDb(now) };
  authAttempts = new AuthAttemptLimiter();
}

/**
 * 개발용 시나리오 전환.
 * default = 시드 데이터, empty = 방금 가입한 새 매장, error = 데이터는 그대로 두고 모든 API가 `INTERNAL`
 */
export function setMockScenario(scenario: MockScenario, now: Date = new Date()): void {
  if (scenario === "default") state = { scenario, db: createSeedDb(now) };
  else if (scenario === "empty") state = { scenario, db: createEmptyDb() };
  else state = { scenario, db: ensureState().db };
}
