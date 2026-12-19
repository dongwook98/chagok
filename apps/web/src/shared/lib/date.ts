import type { IsoDate } from "@chagok/contracts";

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

const kstParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** "2026-12-18" → UTC 자정 `Date`. 시각이 없어서 시간대 영향이 없어요 (입력은 검증된 IsoDate) */
function parseIsoDate(iso: IsoDate): Date {
  const [year = 0, month = 1, day = 1] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function toIsoDate(date: Date): IsoDate {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/**
 * KST 기준 오늘 영업일. UTC 날짜(`toISOString().slice(0, 10)`)는 한국 시간 00:00~09:00에 어제가 나와요.
 * `now`는 테스트에서 시각을 고정하기 위한 인자예요. 컴포넌트에서는 `useBusinessDate()`로 읽어요.
 */
export function todayKst(now: Date = new Date()): IsoDate {
  const parts = Object.fromEntries(kstParts.formatToParts(now).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** 달력 날짜 ± n일. 월말·연말·윤년을 넘어가도 맞아요 */
export function addDays(iso: IsoDate, n: number): IsoDate {
  return toIsoDate(new Date(parseIsoDate(iso).getTime() + n * DAY_MS));
}

/** "2026-12-18" → "2026-12-01" (월 누적 범위의 시작) */
export function monthStart(iso: IsoDate): IsoDate {
  return `${iso.slice(0, 7)}-01`;
}

/** 0(일)~6(토) */
export function dayOfWeek(iso: IsoDate): number {
  return parseIsoDate(iso).getUTCDay();
}

/**
 * "12월 18일 (금)". `now`를 주면 올해가 아닌 날짜에 연도를 앞에 붙여요 ("2025년 12월 18일 (토)").
 * `now` 없이는 연도를 붙이지 않아요 (테스트·차트 툴팁처럼 올해가 분명한 곳).
 */
export function formatKoreanDate(iso: IsoDate, now?: Date): string {
  const date = parseIsoDate(iso);
  const year = date.getUTCFullYear();
  const prefix =
    now !== undefined && year !== Number(todayKst(now).slice(0, 4)) ? `${year}년 ` : "";
  return `${prefix}${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일 (${WEEKDAYS[date.getUTCDay()]})`;
}

/** 차트 축 라벨: "2026-12-08" → "12/8" */
export function formatShortDate(iso: IsoDate): string {
  const date = parseIsoDate(iso);
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}`;
}

/** KST로 옮긴 시각의 구성 요소 (UTC getter로 읽어요) */
function toKst(timestamp: Date): Date {
  return new Date(timestamp.getTime() + KST_OFFSET_MS);
}

/** 12시간제 한국어 시각: "오후 2:12", 자정은 "오전 12:05" */
function formatKstClock(kst: Date): string {
  const hours = kst.getUTCHours();
  const period = hours < 12 ? "오전" : "오후";
  return `${period} ${hours % 12 || 12}:${pad(kst.getUTCMinutes())}`;
}

/**
 * UX-WRITING 2의 상대 시간.
 * 1분 미만 "방금 전", 1시간 미만 "N분 전", 오늘 "오후 2:12", 어제 "어제 오후 2:12", 그 외 "12월 17일".
 * 날짜 경계는 KST예요. `now`보다 미래인 시각은 "방금 전"으로 봐요.
 */
export function formatRelativeTime(isoTimestamp: string, now: Date): string {
  const timestamp = new Date(isoTimestamp);
  const diffMs = now.getTime() - timestamp.getTime();
  if (diffMs < 60_000) return "방금 전";
  if (diffMs < 3_600_000) return `${Math.floor(diffMs / 60_000)}분 전`;

  const kst = toKst(timestamp);
  const day = toIsoDate(kst);
  const today = todayKst(now);
  if (day === today) return formatKstClock(kst);
  if (day === addDays(today, -1)) return `어제 ${formatKstClock(kst)}`;
  return `${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일`;
}

/** "2026-12-18" → "12월 18일" (기간 표기 "12월 1일 ~ 12월 18일"에 써요) */
export function formatMonthDay(iso: IsoDate): string {
  const date = parseIsoDate(iso);
  return `${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일`;
}

/** 다음 KST 자정까지 남은 ms (KST는 일광절약이 없어요). `useBusinessDate`의 자정 타이머가 써요 */
export function msUntilKstMidnight(now: Date = new Date()): number {
  return DAY_MS - ((now.getTime() + KST_OFFSET_MS) % DAY_MS);
}

/** 마감 시각 같은 날짜+시각: "12월 18일 오후 11:00" (KST) */
export function formatKstDateTime(isoTimestamp: string): { date: string; time: string } {
  const kst = toKst(new Date(isoTimestamp));
  return {
    date: `${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일`,
    time: formatKstClock(kst),
  };
}
