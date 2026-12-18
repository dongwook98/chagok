import type { Activity, ActivityType, IsoDate } from "@chagok/contracts";

import { closingStatusOf } from "../aggregate";
import type { MockDb } from "../db";

/** `prefix_<숫자>` id 중 가장 큰 번호 + 1. 시드 id(`sl_1`…)와 겹치지 않아요 */
export function nextId(prefix: string, existingIds: readonly string[]): string {
  let max = 0;
  for (const id of existingIds) {
    const match = /_(\d+)$/.exec(id);
    if (match?.[1]) max = Math.max(max, Number(match[1]));
  }
  return `${prefix}_${max + 1}`;
}

/** 마감한(`closed`) 날인지. 다시 연(`reopened`) 날과 기록 없는 날(`open`)은 수정할 수 있어요 */
export function isDayClosed(db: MockDb, date: IsoDate): boolean {
  return closingStatusOf(db.closings, date) === "closed";
}

/** 메모: 비었거나 공백뿐이면 `null`, 아니면 앞뒤 공백을 지운 값 */
export function normalizeMemo(memo: string | null | undefined): string | null {
  const trimmed = memo?.trim();
  return trimmed ? trimmed : null;
}

/** 운영 기록을 쌓아요 (append-only, DATA-MODEL 3.9). 대시보드의 최근 기록이 이걸 읽어요 */
export function appendActivity(
  db: MockDb,
  activity: { type: ActivityType; summary: string; refId: string | null },
  now: Date,
): Activity {
  const entry: Activity = {
    id: nextId(
      "a",
      db.activities.map((a) => a.id),
    ),
    ...activity,
    createdAt: now.toISOString(),
  };
  db.activities.push(entry);
  return entry;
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
