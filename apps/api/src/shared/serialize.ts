import type { IsoDate } from "@chagok/contracts";

// DB 값(BigInt·Decimal·Date)과 API 값(number·문자열)을 바꾸는 함수들이에요.

/** 금액(BigInt) → number. 최대 9,999,999,999라 2^53 안이지만, 넘으면 조용히 틀리지 않게 던져요 */
export function bigintToNumber(value: bigint): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n)) throw new RangeError(`number로 바꿀 수 없는 금액이에요: ${value}`);
  return n;
}

/** number(정수 원) → BigInt. 정수가 아니면 던져요 */
export function numberToBigint(value: number): bigint {
  if (!Number.isSafeInteger(value)) throw new RangeError(`정수가 아니에요: ${value}`);
  return BigInt(value);
}

/** 수량(Prisma `Decimal(10,2)`) → number. Decimal은 `toNumber()`만 쓰면 돼서 구조로만 받아요 */
export function decimalToNumber(value: { toNumber(): number }): number {
  return value.toNumber();
}

/**
 * `@db.Date` 컬럼 값 → 영업일 `YYYY-MM-DD`. Prisma는 날짜만 있는 컬럼을 UTC 자정 `Date`로 주고받아서
 * 시간대 변환 없이 UTC 날짜를 그대로 읽어요. KST 보정(+9시간)을 하면 오히려 하루가 밀려요.
 * "오늘"을 정하는 건 별개예요: `todayKst()` (ARCHITECTURE 9).
 */
export function dateToBusinessDate(value: Date): IsoDate {
  return value.toISOString().slice(0, 10);
}

/** 영업일 `YYYY-MM-DD` → `@db.Date` 컬럼에 넣을 UTC 자정 `Date` */
export function businessDateToDate(value: IsoDate): Date {
  return new Date(`${value}T00:00:00.000Z`);
}
