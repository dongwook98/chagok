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
};

export const AUTH_ATTEMPT_POLICIES: AuthAttemptPolicies = {
  loginPerAccount: { limit: 5, windowMs: 15 * MINUTE },
  loginPerIp: { limit: 30, windowMs: 15 * MINUTE },
  signupPerIp: { limit: 10, windowMs: 60 * MINUTE },
};

/** 메모리를 무한히 쓰지 않도록 키 수를 제한해요. 넘으면 끝난 창부터, 그래도 많으면 오래된 키부터 지워요 */
const MAX_KEYS = 10_000;

type Bucket = { count: number; resetAt: number };

export type AttemptDecision = { ok: true } | { ok: false; retryAfterMs: number };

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
      this.buckets.set(key, { count: 1, resetAt: now + this.policy.windowMs });
      return { ok: true };
    }
    if (bucket.count >= this.policy.limit) return { ok: false, retryAfterMs: bucket.resetAt - now };
    bucket.count += 1;
    return { ok: true };
  }

  /** 잡아 둔 시도 하나를 돌려줘요 (실패가 아니었을 때) */
  release(key: string): void {
    const bucket = this.buckets.get(key);
    if (bucket) bucket.count = Math.max(0, bucket.count - 1);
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

/** 시도를 잡은 결과. 통과했으면 끝난 뒤 `finish(성공 여부)`를 꼭 불러요 */
export type AuthAttempt =
  { ok: true; finish: (succeeded: boolean) => void } | { ok: false; retryAfterMs: number };

/**
 * 로그인·가입 시도 제한. 요청을 처리하기 **전에** 시도를 잡아서(scrypt보다 먼저), 동시에 몰려와도 한도를 넘지 않아요.
 * - 로그인: IP+이메일·IP 둘 다 잡고, 성공하면 IP+이메일 기록을 비우고 IP 몫은 돌려줘요 (정상 사용자는 실패만 세요)
 * - 가입: IP 몫을 잡고 돌려주지 않아요 (성공도 세요)
 * `ip`를 알 수 없는 환경(브라우저 MSW)은 고정 값을 넘겨요.
 */
export class AuthAttemptLimiter {
  private readonly loginPerAccount: AttemptCounter;
  private readonly loginPerIp: AttemptCounter;
  private readonly signupPerIp: AttemptCounter;

  constructor(policies: AuthAttemptPolicies = AUTH_ATTEMPT_POLICIES) {
    this.loginPerAccount = new AttemptCounter(policies.loginPerAccount);
    this.loginPerIp = new AttemptCounter(policies.loginPerIp);
    this.signupPerIp = new AttemptCounter(policies.signupPerIp);
  }

  beginLogin(ip: string, email: string, now: number = Date.now()): AuthAttempt {
    const accountKey = `${ip}\n${email.toLowerCase()}`;
    const account = this.loginPerAccount.take(accountKey, now);
    if (!account.ok) return account;
    const perIp = this.loginPerIp.take(ip, now);
    if (!perIp.ok) {
      this.loginPerAccount.release(accountKey);
      return perIp;
    }
    return {
      ok: true,
      finish: (succeeded) => {
        if (!succeeded) return;
        this.loginPerAccount.reset(accountKey);
        this.loginPerIp.release(ip);
      },
    };
  }

  beginSignup(ip: string, now: number = Date.now()): AuthAttempt {
    const perIp = this.signupPerIp.take(ip, now);
    return perIp.ok ? { ok: true, finish: () => {} } : perIp;
  }
}

/** `Retry-After` 헤더 값(초, 올림) */
export function retryAfterSeconds(retryAfterMs: number): number {
  return Math.max(1, Math.ceil(retryAfterMs / 1000));
}
