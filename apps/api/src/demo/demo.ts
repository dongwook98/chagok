import { DEMO_ACCOUNT_EMAIL } from "@chagok/contracts";

/**
 * 둘러보기(데모) 켜짐 여부. 환경 변수 `DEMO_ENABLED=1`일 때만 켜져요 (배포 기본값은 compose가 정해요).
 * 요청마다 읽어서, 꺼져 있으면 `/auth/demo`가 404이고 데모 계정도 읽기 전용이 아니에요 (개발 시드 계정은 그대로 써요).
 */
export function isDemoEnabled(): boolean {
  return process.env.DEMO_ENABLED === "1";
}

/** 읽기 전용으로 다룰 데모 계정인지. 데모가 꺼져 있으면 같은 이메일이어도 아니에요 */
export function isDemoAccount(email: string): boolean {
  return isDemoEnabled() && email.toLowerCase() === DEMO_ACCOUNT_EMAIL;
}

/** 데모 세션에서도 허용하는 메서드. 나머지(POST·PATCH·DELETE …)는 `DEMO_READ_ONLY`예요 */
const READ_METHODS: ReadonlySet<string> = new Set(["GET", "HEAD", "OPTIONS"]);

export function isReadMethod(method: string): boolean {
  return READ_METHODS.has(method.toUpperCase());
}

/** 매일 초기화하는 시각: 한국 시간 04:30 (영업 시간 밖이고 `todayKst`가 막 바뀐 뒤예요) */
const RESET_HOUR_KST = 4;
const RESET_MINUTE_KST = 30;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 초기화를 끝낸 직후 다시 같은 시각에 걸리지 않게 두는 최소 간격 (타이머가 조금 일찍 깨어도 같은 날 두 번 돌지 않아요) */
export const RESET_MIN_GAP_MS = 60_000;

/** `DEMO_RESET_DISABLED=1`이면 매일 초기화 타이머를 켜지 않아요 (시작할 때 계정 보장은 해요). 같은 DB를 쓰는 테스트 서버용이에요 */
export function isDemoResetDisabled(): boolean {
  return process.env.DEMO_RESET_DISABLED === "1";
}

/**
 * `now`에서 `minGapMs` 이상 지난 뒤 처음 오는 04:30 KST까지 남은 밀리초
 * (한국은 서머타임이 없어서 하루가 항상 24시간이에요)
 */
export function msUntilNextReset(now: Date | number = Date.now(), minGapMs = 0): number {
  const base = typeof now === "number" ? now : now.getTime();
  return minGapMs + msUntilReset(base + minGapMs);
}

function msUntilReset(nowMs: number): number {
  // KST 시각을 UTC 필드처럼 다루려고 9시간을 더한 값에서 하루 안의 위치를 구해요
  const sinceKstMidnight = (((nowMs + KST_OFFSET_MS) % DAY_MS) + DAY_MS) % DAY_MS;
  const target = (RESET_HOUR_KST * 60 + RESET_MINUTE_KST) * 60 * 1000;
  const wait = target - sinceKstMidnight;
  return wait > 0 ? wait : wait + DAY_MS;
}
