import { describe, expect, it } from "vitest";

import {
  AttemptCounter,
  AUTH_ATTEMPT_POLICIES,
  AuthAttemptLimiter,
  retryAfterSeconds,
} from "./auth-attempts";

const MIN = 60_000;

function failLogins(
  limiter: AuthAttemptLimiter,
  ip: string,
  email: string,
  times: number,
  now = 0,
) {
  for (let i = 0; i < times; i += 1) {
    const attempt = limiter.beginLogin(ip, email, now);
    if (!attempt.ok) throw new Error(`${i + 1}번째 시도가 막혔어요`);
    attempt.finish("failure");
  }
}

describe("AttemptCounter", () => {
  it("창 안에서 limit번까지 받고, 넘으면 남은 시간을 돌려줘요", () => {
    const counter = new AttemptCounter({ limit: 2, windowMs: 10 * MIN });
    expect(counter.take("k", 0)).toEqual({ ok: true, resetAt: 10 * MIN });
    expect(counter.take("k", 1 * MIN)).toEqual({ ok: true, resetAt: 10 * MIN });
    expect(counter.take("k", 4 * MIN)).toEqual({ ok: false, retryAfterMs: 6 * MIN });
    // 막힌 시도는 세지 않아서 창이 늘어나지 않아요
    expect(counter.take("k", 10 * MIN)).toEqual({ ok: true, resetAt: 20 * MIN });
  });

  it("release는 잡은 몫을 돌려주고(0이면 키를 지워요) reset은 기록을 지워요", () => {
    const counter = new AttemptCounter({ limit: 1, windowMs: MIN });
    counter.take("k", 0);
    counter.release("k", MIN);
    expect(counter.size).toBe(0);
    expect(counter.take("k", 0).ok).toBe(true);
    expect(counter.take("k", 0).ok).toBe(false);
    counter.reset("k");
    expect(counter.take("k", 0).ok).toBe(true);
  });

  it("release는 그사이 창이 바뀌었으면 새 창을 건드리지 않아요", () => {
    const counter = new AttemptCounter({ limit: 1, windowMs: MIN });
    const first = counter.take("k", 0);
    if (!first.ok) throw new Error("막히면 안 돼요");
    expect(counter.take("k", MIN).ok).toBe(true); // 새 창
    counter.release("k", first.resetAt);
    expect(counter.take("k", MIN).ok).toBe(false);
  });

  it("키가 너무 많으면 끝난 창부터, 그다음 오래된 키부터 지워요", () => {
    const counter = new AttemptCounter({ limit: 1, windowMs: MIN }, 3);
    counter.take("a", 0);
    counter.take("b", 0);
    counter.take("c", 2 * MIN);
    counter.take("d", 2 * MIN); // a·b는 창이 끝나서 지워져요
    expect(counter.size).toBe(2);
    counter.take("e", 2 * MIN);
    counter.take("f", 2 * MIN); // 가장 오래된 c가 지워져요
    expect(counter.size).toBe(3);
    expect(counter.take("c", 2 * MIN).ok).toBe(true);
  });
});

describe("AuthAttemptLimiter — 로그인", () => {
  const { limit, windowMs } = AUTH_ATTEMPT_POLICIES.loginPerAccount;

  it("같은 IP·이메일로 limit번 실패하면 다음 시도는 막혀요 (이메일 대소문자 무시)", () => {
    const limiter = new AuthAttemptLimiter();
    failLogins(limiter, "1.1.1.1", "a@b.co", limit);
    const blocked = limiter.beginLogin("1.1.1.1", "A@B.co", 1000);
    expect(blocked).toEqual({ ok: false, retryAfterMs: windowMs - 1000 });
    // 다른 IP·다른 이메일은 영향 없어요 (계정 잠금이 아니에요)
    expect(limiter.beginLogin("2.2.2.2", "a@b.co", 1000).ok).toBe(true);
    expect(limiter.beginLogin("1.1.1.1", "c@d.co", 1000).ok).toBe(true);
    // 창이 끝나면 다시 받아요
    expect(limiter.beginLogin("1.1.1.1", "a@b.co", windowMs).ok).toBe(true);
  });

  it("성공하면 그 계정의 실패 기록이 지워져요 (정상 사용자는 영향 없음)", () => {
    const limiter = new AuthAttemptLimiter();
    failLogins(limiter, "ip", "a@b.co", limit - 1);
    const ok = limiter.beginLogin("ip", "a@b.co", 0);
    if (!ok.ok) throw new Error("막히면 안 돼요");
    ok.finish("success");
    failLogins(limiter, "ip", "a@b.co", limit - 1);
    expect(limiter.beginLogin("ip", "a@b.co", 0).ok).toBe(true);
  });

  it("성공한 로그인은 IP 한도도 쓰지 않아요", () => {
    const limiter = new AuthAttemptLimiter({
      ...AUTH_ATTEMPT_POLICIES,
      loginPerIp: { limit: 2, windowMs: MIN },
    });
    for (let i = 0; i < 10; i += 1) {
      const attempt = limiter.beginLogin("ip", "a@b.co", 0);
      if (!attempt.ok) throw new Error("막히면 안 돼요");
      attempt.finish("success");
    }
  });

  it("같은 IP가 여러 이메일로 실패하면 IP 한도에서 막히고, 계정 몫은 돌려줘요", () => {
    const limiter = new AuthAttemptLimiter({
      ...AUTH_ATTEMPT_POLICIES,
      loginPerIp: { limit: 3, windowMs: MIN },
    });
    failLogins(limiter, "ip", "a@b.co", 1);
    failLogins(limiter, "ip", "b@b.co", 1);
    failLogins(limiter, "ip", "c@b.co", 1);
    expect(limiter.beginLogin("ip", "d@b.co", 0)).toEqual({ ok: false, retryAfterMs: MIN });
    expect(limiter.beginLogin("other", "d@b.co", 0).ok).toBe(true);
  });

  it("서버 오류(error)는 실패로 세지 않아요", () => {
    const limiter = new AuthAttemptLimiter();
    for (let i = 0; i < limit * 3; i += 1) {
      const attempt = limiter.beginLogin("ip", "a@b.co", 0);
      if (!attempt.ok) throw new Error("막히면 안 돼요");
      attempt.finish("error");
    }
  });

  it("IP에서 막힌 요청은 이메일별 키를 만들지 않아요 (다른 계정 기록을 밀어내지 못해요)", () => {
    const limiter = new AuthAttemptLimiter({
      ...AUTH_ATTEMPT_POLICIES,
      loginPerIp: { limit: 1, windowMs: MIN },
    });
    failLogins(limiter, "ip", "a@b.co", 1);
    const counters = limiter as unknown as { loginPerAccount: { size: number } };
    for (let i = 0; i < 50; i += 1) limiter.beginLogin("ip", `r${i}@b.co`, 0);
    expect(counters.loginPerAccount.size).toBe(1);
  });

  it("결과를 기다리는 동시 시도도 한도를 넘지 않아요 (처리 전에 잡아요)", () => {
    const limiter = new AuthAttemptLimiter();
    const pending = Array.from({ length: limit + 3 }, () => limiter.beginLogin("ip", "a@b.co", 0));
    expect(pending.filter((attempt) => attempt.ok)).toHaveLength(limit);
  });
});

describe("AuthAttemptLimiter — 가입", () => {
  it("가입 중 서버 오류(error)는 세지 않아요", () => {
    const limiter = new AuthAttemptLimiter();
    for (let i = 0; i < AUTH_ATTEMPT_POLICIES.signupPerIp.limit * 2; i += 1) {
      const attempt = limiter.beginSignup("ip", 0);
      if (!attempt.ok) throw new Error("막히면 안 돼요");
      attempt.finish("error");
    }
  });

  it("같은 IP의 가입은 성공도 세요", () => {
    const { limit, windowMs } = AUTH_ATTEMPT_POLICIES.signupPerIp;
    const limiter = new AuthAttemptLimiter();
    for (let i = 0; i < limit; i += 1) {
      const attempt = limiter.beginSignup("ip", 0);
      if (!attempt.ok) throw new Error("막히면 안 돼요");
      attempt.finish("success");
    }
    expect(limiter.beginSignup("ip", 0)).toEqual({ ok: false, retryAfterMs: windowMs });
    expect(limiter.beginSignup("other", 0).ok).toBe(true);
  });
});

it("Retry-After는 초 단위로 올림하고 최소 1초예요", () => {
  expect(retryAfterSeconds(1)).toBe(1);
  expect(retryAfterSeconds(1500)).toBe(2);
  expect(retryAfterSeconds(0)).toBe(1);
});
