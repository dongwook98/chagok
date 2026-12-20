/**
 * 로그인·가입 시도 횟수 제한 (API-SPEC 3). 저장소 없이 메모리에서 세고, 목업 서버와 api가 같은 규칙을 써요.
 * 고정 창(fixed window): 키별 첫 시도부터 `windowMs` 동안 `limit`번까지 받고, 넘으면 창이 끝날 때까지 막아요.
 * 막힌 요청은 세지 않아서 창이 늘어나지 않아요. 계정 잠금이 아니라 "잠시 뒤에 다시"예요.
 */
export type AttemptPolicy = { limit: number; windowMs: number };

const MINUTE = 60_000;

export type AuthAttemptPolicies = {
  /** 같은 IP + 같은 이메일의 로그인 실패. 비밀번호 대입을 막아요. 로그인에 성공하면 비워요 */
  loginPerAccount: AttemptPolicy;
  /** 같은 IP의 로그인 실패 (여러 이메일로 돌려 쓰는 대입·scrypt 부하를 막아요) */
  loginPerIp: AttemptPolicy;
  /** 같은 IP의 가입 시도 (성공도 세요. 가입마다 scrypt를 돌고 매장을 만들어요) */
  signupPerIp: AttemptPolicy;
  /** 같은 IP의 둘러보기 시작 (세션 행이 쌓이는 걸 막아요. 성공도 세요) */
  demoPerIp: AttemptPolicy;
};

export const AUTH_ATTEMPT_POLICIES: AuthAttemptPolicies = {
  loginPerAccount: { limit: 5, windowMs: 15 * MINUTE },
  loginPerIp: { limit: 30, windowMs: 15 * MINUTE },
  signupPerIp: { limit: 10, windowMs: 60 * MINUTE },
  demoPerIp: { limit: 30, windowMs: 15 * MINUTE },
};

/** 메모리를 무한히 쓰지 않도록 키 수를 제한해요. 넘으면 끝난 창부터, 그래도 많으면 오래된 키부터 지워요 */
const MAX_KEYS = 10_000;

type Bucket = { count: number; resetAt: number };

/** 통과하면 잡은 창(`resetAt`)을 돌려줘요. `release`가 다른 창의 몫을 돌려주지 않게 같이 넘겨요 */
export type AttemptDecision = { ok: true; resetAt: number } | { ok: false; retryAfterMs: number };

/** 키별 고정 창 카운터 */
export class AttemptCounter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(
    private readonly policy: AttemptPolicy,
    private readonly maxKeys = MAX_KEYS,
  ) {}

  /** 시도 하나를 먼저 잡아요. 한도를 넘었으면 세지 않고 남은 시간을 돌려줘요 */
  take(key: string, now: number): AttemptDecision {
    const bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      this.buckets.delete(key);
      this.prune(now);
      const resetAt = now + this.policy.windowMs;
      this.buckets.set(key, { count: 1, resetAt });
      return { ok: true, resetAt };
    }
    if (bucket.count >= this.policy.limit) return { ok: false, retryAfterMs: bucket.resetAt - now };
    bucket.count += 1;
    return { ok: true, resetAt: bucket.resetAt };
  }

  /**
   * `take`로 잡은 몫 하나를 돌려줘요 (실패가 아니었을 때). 그사이 창이 바뀌었으면 새 창은 건드리지 않아요.
   * 0이 되면 키를 지워서, 돌려준 시도가 메모리에 빈 키로 남지 않아요.
   */
  release(key: string, resetAt: number): void {
    const bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt !== resetAt) return;
    bucket.count -= 1;
    if (bucket.count <= 0) this.buckets.delete(key);
  }

  /** 키의 기록을 지워요 */
  reset(key: string): void {
    this.buckets.delete(key);
  }

  get size(): number {
    return this.buckets.size;
  }

  private prune(now: number): void {
    if (this.buckets.size < this.maxKeys) return;
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
    // Map은 넣은 순서를 지켜서 앞쪽이 가장 오래된 키예요
    for (const key of this.buckets.keys()) {
      if (this.buckets.size < this.maxKeys) break;
      this.buckets.delete(key);
    }
  }
}

/**
 * 시도의 결과.
 * - `success`: 로그인·가입 성공
 * - `failure`: 시도로 세는 실패 (로그인 `UNAUTHORIZED`, 가입 중복 이메일 등)
 * - `error`: 사용자 탓이 아닌 오류 (DB 장애·500). 세지 않고 몫을 돌려줘요
 */
export type AttemptOutcome = "success" | "failure" | "error";

/** 시도를 잡은 결과. 통과했으면 끝난 뒤 `finish(결과)`를 꼭 불러요 */
export type AuthAttempt =
  { ok: true; finish: (outcome: AttemptOutcome) => void } | { ok: false; retryAfterMs: number };

/**
 * 로그인·가입 시도 제한. 요청을 처리하기 **전에** 시도를 잡아서(scrypt보다 먼저), 동시에 몰려와도 한도를 넘지 않아요.
 * - 로그인: IP·IP+이메일 둘 다 잡고, 성공하면 IP+이메일 기록을 비우고 IP 몫은 돌려줘요 (정상 사용자는 실패만 세요)
 * - 가입: IP 몫을 잡고 성공·실패 모두 세요 (`error`만 돌려줘요)
 * IP를 먼저 확인해서, IP에서 막힌 요청이 이메일별 키를 만들지 않아요 (키를 채워 다른 계정 기록을 밀어내지 못해요).
 * `ip`를 알 수 없는 환경(브라우저 MSW)은 고정 값을 넘겨요.
 */
export class AuthAttemptLimiter {
  private readonly loginPerAccount: AttemptCounter;
  private readonly loginPerIp: AttemptCounter;
  private readonly signupPerIp: AttemptCounter;
  private readonly demoPerIp: AttemptCounter;

  constructor(policies: AuthAttemptPolicies = AUTH_ATTEMPT_POLICIES) {
    this.loginPerAccount = new AttemptCounter(policies.loginPerAccount);
    this.loginPerIp = new AttemptCounter(policies.loginPerIp);
    this.signupPerIp = new AttemptCounter(policies.signupPerIp);
    this.demoPerIp = new AttemptCounter(policies.demoPerIp);
  }

  beginLogin(ip: string, email: string, now: number = Date.now()): AuthAttempt {
    const perIp = this.loginPerIp.take(ip, now);
    if (!perIp.ok) return perIp;
    const accountKey = `${ip}\n${email.toLowerCase()}`;
    const account = this.loginPerAccount.take(accountKey, now);
    if (!account.ok) {
      this.loginPerIp.release(ip, perIp.resetAt);
      return account;
    }
    return {
      ok: true,
      finish: (outcome) => {
        if (outcome === "failure") return;
        this.loginPerIp.release(ip, perIp.resetAt);
        if (outcome === "success") this.loginPerAccount.reset(accountKey);
        else this.loginPerAccount.release(accountKey, account.resetAt);
      },
    };
  }

  beginSignup(ip: string, now: number = Date.now()): AuthAttempt {
    const perIp = this.signupPerIp.take(ip, now);
    if (!perIp.ok) return perIp;
    return {
      ok: true,
      finish: (outcome) => {
        if (outcome === "error") this.signupPerIp.release(ip, perIp.resetAt);
      },
    };
  }

  /** 둘러보기 시작: 가입처럼 IP 몫을 잡고 성공도 세요 (`error`만 돌려줘요) */
  beginDemo(ip: string, now: number = Date.now()): AuthAttempt {
    const perIp = this.demoPerIp.take(ip, now);
    if (!perIp.ok) return perIp;
    return {
      ok: true,
      finish: (outcome) => {
        if (outcome === "error") this.demoPerIp.release(ip, perIp.resetAt);
      },
    };
  }
}

/** `Retry-After` 헤더 값(초, 올림) */
export function retryAfterSeconds(retryAfterMs: number): number {
  return Math.max(1, Math.ceil(retryAfterMs / 1000));
}
