import type { IsoDate } from "@chagok/contracts";

/** 메모: 비었거나 공백뿐이면 `null`, 아니면 앞뒤 공백을 지운 값 */
export function normalizeMemo(memo: string | null | undefined): string | null {
  const trimmed = memo?.trim();
  return trimmed ? trimmed : null;
}

/** 최신순: 영업일 → 만든 시각 → id 번호 (모두 내림차순) */
export function byNewest<T extends { id: string; createdAt: string; businessDate: IsoDate }>(
  a: T,
  b: T,
): number {
  return (
    b.businessDate.localeCompare(a.businessDate) ||
    b.createdAt.localeCompare(a.createdAt) ||
    b.id.localeCompare(a.id, "en", { numeric: true })
  );
}
