import { describe, expect, it } from "vitest";

import {
  addDays,
  dayOfWeek,
  formatKoreanDate,
  formatMonthDay,
  formatRelativeTime,
  formatShortDate,
  monthStart,
  msUntilKstMidnight,
  todayKst,
} from "./date";

describe("todayKst", () => {
  it("KST 새벽(UTC 전날 15:30)은 KST 날짜예요", () => {
    expect(todayKst(new Date("2026-12-17T15:30:00Z"))).toBe("2026-12-18");
  });
  it("KST 자정 직전·직후를 가려요", () => {
    expect(todayKst(new Date("2026-12-17T14:59:59Z"))).toBe("2026-12-17");
    expect(todayKst(new Date("2026-12-17T15:00:00Z"))).toBe("2026-12-18");
  });
  it("연말 UTC 15시는 해를 넘겨요", () => {
    expect(todayKst(new Date("2026-12-31T15:00:00Z"))).toBe("2027-01-01");
  });
});

describe("addDays", () => {
  it("월말·연말·윤년을 넘어가요", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(addDays("2026-12-18", -6)).toBe("2026-12-12");
    expect(addDays("2026-12-18", 0)).toBe("2026-12-18");
  });
});

describe("monthStart", () => {
  it("그 달 1일을 돌려줘요", () => {
    expect(monthStart("2026-12-18")).toBe("2026-12-01");
    expect(monthStart("2026-02-01")).toBe("2026-02-01");
  });
});

describe("dayOfWeek / formatKoreanDate / formatShortDate", () => {
  it("2026-12-18은 금요일이에요", () => {
    expect(dayOfWeek("2026-12-18")).toBe(5);
    expect(formatKoreanDate("2026-12-18")).toBe("12월 18일 (금)");
  });
  it("요일을 날짜마다 맞게 만들어요", () => {
    expect(formatKoreanDate("2026-12-19")).toBe("12월 19일 (토)");
    expect(formatKoreanDate("2026-12-20")).toBe("12월 20일 (일)");
    expect(formatKoreanDate("2026-01-05")).toBe("1월 5일 (월)");
  });
  it("now를 주면 올해가 아닌 날짜에만 연도를 붙여요", () => {
    const now = new Date("2026-12-19T03:00:00Z");
    expect(formatKoreanDate("2025-12-18", now)).toBe("2025년 12월 18일 (목)");
    expect(formatKoreanDate("2026-12-18", now)).toBe("12월 18일 (금)");
  });
  it("축 라벨은 0 없이 M/D예요", () => {
    expect(formatShortDate("2026-12-18")).toBe("12/18");
    expect(formatShortDate("2026-12-01")).toBe("12/1");
    expect(formatShortDate("2026-01-09")).toBe("1/9");
  });
});

describe("formatRelativeTime", () => {
  // 2026-12-18 14:30 KST
  const now = new Date("2026-12-18T05:30:00Z");

  it("1분 미만은 방금 전이에요 (미래 시각 포함)", () => {
    expect(formatRelativeTime("2026-12-18T05:29:30Z", now)).toBe("방금 전");
    expect(formatRelativeTime("2026-12-18T05:31:00Z", now)).toBe("방금 전");
  });
  it("1시간 미만은 N분 전이에요", () => {
    expect(formatRelativeTime("2026-12-18T05:29:00Z", now)).toBe("1분 전");
    expect(formatRelativeTime("2026-12-18T04:31:00Z", now)).toBe("59분 전");
  });
  it("오늘은 12시간제 시각이에요", () => {
    expect(formatRelativeTime("2026-12-18T04:12:00Z", now)).toBe("오후 1:12");
    expect(formatRelativeTime("2026-12-18T01:05:00Z", now)).toBe("오전 10:05");
    expect(formatRelativeTime("2026-12-17T15:05:00Z", now)).toBe("오전 12:05");
    expect(formatRelativeTime("2026-12-18T03:00:00Z", now)).toBe("오후 12:00");
  });
  it("어제는 어제 + 시각이에요 (KST 날짜 기준)", () => {
    expect(formatRelativeTime("2026-12-17T05:12:00Z", now)).toBe("어제 오후 2:12");
    expect(formatRelativeTime("2026-12-17T14:59:00Z", now)).toBe("어제 오후 11:59");
  });
  it("그 외에는 M월 D일이에요", () => {
    expect(formatRelativeTime("2026-12-16T05:12:00Z", now)).toBe("12월 16일");
    expect(formatRelativeTime("2025-12-18T05:12:00Z", now)).toBe("12월 18일");
  });
  it("자정 직후에는 1시간 안이어도 분 단위가 먼저예요", () => {
    const afterMidnight = new Date("2026-12-17T15:10:00Z"); // KST 12-18 00:10
    expect(formatRelativeTime("2026-12-17T14:50:00Z", afterMidnight)).toBe("20분 전");
    expect(formatRelativeTime("2026-12-17T13:50:00Z", afterMidnight)).toBe("어제 오후 10:50");
  });
});

describe("formatMonthDay", () => {
  it("요일 없이 M월 D일이에요", () => {
    expect(formatMonthDay("2026-12-01")).toBe("12월 1일");
    expect(formatMonthDay("2026-12-18")).toBe("12월 18일");
  });
});

describe("msUntilKstMidnight", () => {
  it("다음 KST 자정까지 남은 시간이에요", () => {
    expect(msUntilKstMidnight(new Date("2026-12-18T14:59:00Z"))).toBe(60_000);
    expect(msUntilKstMidnight(new Date("2026-12-17T15:00:00Z"))).toBe(86_400_000);
  });
});
