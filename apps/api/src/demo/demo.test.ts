import { describe, expect, it } from "vitest";

import { isDemoAccount, isReadMethod, msUntilNextReset } from "./demo";

const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;

describe("msUntilNextReset (04:30 KST = 전날 19:30 UTC)", () => {
  it("04:30 전이면 오늘 04:30까지예요", () => {
    // 2026-12-21 03:30 KST = 2026-12-20 18:30 UTC
    expect(msUntilNextReset(Date.UTC(2026, 11, 20, 18, 30))).toBe(HOUR);
  });

  it("정각 04:30이면 다음 날 같은 시각까지예요 (24시간)", () => {
    expect(msUntilNextReset(Date.UTC(2026, 11, 20, 19, 30))).toBe(24 * HOUR);
  });

  it("04:30이 지났으면 다음 날 04:30까지예요", () => {
    // 2026-12-21 04:31 KST
    expect(msUntilNextReset(Date.UTC(2026, 11, 20, 19, 31))).toBe(24 * HOUR - MINUTE);
    // 2026-12-21 23:30 KST = 14:30 UTC → 5시간
    expect(msUntilNextReset(Date.UTC(2026, 11, 21, 14, 30))).toBe(5 * HOUR);
  });

  it("minGapMs: 타이머가 조금 일찍 깨어도 같은 날 다시 걸리지 않아요", () => {
    const gap = 60_000;
    // 04:29:59.5에 깨어났어요 (04:30보다 0.5초 일찍). 간격 없이는 0.5초 뒤, 간격이 있으면 다음 날이에요
    const early = Date.UTC(2026, 11, 20, 19, 29, 59, 500);
    expect(msUntilNextReset(early)).toBe(500);
    expect(msUntilNextReset(early, gap)).toBe(24 * HOUR + 500);
    // 04:30:00.1에 끝났어요
    const late = Date.UTC(2026, 11, 20, 19, 30, 0, 100);
    expect(msUntilNextReset(late, gap)).toBe(24 * HOUR - 100);
  });

  it("Date도 받아요", () => {
    expect(msUntilNextReset(new Date(Date.UTC(2026, 11, 20, 18, 30)))).toBe(HOUR);
  });
});

describe("데모 판정", () => {
  it("DEMO_ENABLED=1이고 데모 이메일일 때만 데모 계정이에요 (대소문자 무시)", () => {
    const before = process.env.DEMO_ENABLED;
    try {
      process.env.DEMO_ENABLED = "1";
      expect(isDemoAccount("demo@chagok.app")).toBe(true);
      expect(isDemoAccount("Demo@Chagok.app")).toBe(true);
      expect(isDemoAccount("owner@example.com")).toBe(false);
      delete process.env.DEMO_ENABLED;
      expect(isDemoAccount("demo@chagok.app")).toBe(false);
    } finally {
      if (before === undefined) delete process.env.DEMO_ENABLED;
      else process.env.DEMO_ENABLED = before;
    }
  });

  it("GET·HEAD·OPTIONS만 읽기예요", () => {
    expect(["GET", "HEAD", "OPTIONS", "get"].every(isReadMethod)).toBe(true);
    expect(["POST", "PATCH", "PUT", "DELETE"].some(isReadMethod)).toBe(false);
  });
});
