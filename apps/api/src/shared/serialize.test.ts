import { describe, expect, it } from "vitest";

import {
  bigintToNumber,
  businessDateToDate,
  dateToBusinessDate,
  decimalToNumber,
  numberToBigint,
} from "./serialize";

describe("금액 BigInt ↔ number", () => {
  it("최대 금액까지 정확해요", () => {
    expect(bigintToNumber(9_999_999_999n)).toBe(9_999_999_999);
    expect(numberToBigint(9_999_999_999)).toBe(9_999_999_999n);
    expect(bigintToNumber(0n)).toBe(0);
  });

  it("안전한 정수 범위를 넘으면 던져요", () => {
    expect(() => bigintToNumber(2n ** 60n)).toThrow(RangeError);
  });

  it("정수가 아닌 number는 BigInt로 못 바꿔요", () => {
    expect(() => numberToBigint(1.5)).toThrow(RangeError);
    expect(() => numberToBigint(Number.NaN)).toThrow(RangeError);
  });
});

describe("수량 Decimal → number", () => {
  it("toNumber()를 써요", () => {
    expect(decimalToNumber({ toNumber: () => 12.34 })).toBe(12.34);
  });
});

describe("영업일 Date ↔ YYYY-MM-DD", () => {
  it("UTC 자정 Date를 날짜 그대로 읽어요 (시간대 보정 없음)", () => {
    expect(dateToBusinessDate(new Date("2026-12-31T00:00:00.000Z"))).toBe("2026-12-31");
    expect(dateToBusinessDate(new Date("2026-01-01T00:00:00.000Z"))).toBe("2026-01-01");
  });

  it("문자열을 UTC 자정 Date로 만들고 다시 돌아와요", () => {
    const date = businessDateToDate("2026-02-28");
    expect(date.toISOString()).toBe("2026-02-28T00:00:00.000Z");
    expect(dateToBusinessDate(date)).toBe("2026-02-28");
  });

  it("실행 환경의 시간대와 상관없어요", () => {
    const original = process.env.TZ;
    process.env.TZ = "Asia/Seoul";
    try {
      expect(dateToBusinessDate(businessDateToDate("2026-12-31"))).toBe("2026-12-31");
    } finally {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    }
  });
});
