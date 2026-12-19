import type { Activity, ActivityType, IsoDate } from "@chagok/contracts";
import { checkDaysOpen } from "@chagok/domain";

import type { MockDb } from "../db";
import type { OpResult } from "./result";

/** `prefix_<숫자>` id 중 가장 큰 번호 + 1. 시드 id(`sl_1`…)와 겹치지 않아요 (저장소가 정하는 일이라 목업에 둬요) */
export function nextId(prefix: string, existingIds: readonly string[]): string {
  let max = 0;
  for (const id of existingIds) {
    const match = /_(\d+)$/.exec(id);
    if (match?.[1]) max = Math.max(max, Number(match[1]));
  }
  return `${prefix}_${max + 1}`;
}

/** 마감한 날이 있으면 `DAY_CLOSED` (규칙은 domain의 `checkDaysOpen`) */
export function checkOpen(db: MockDb, ...dates: IsoDate[]): OpResult<null> {
  return checkDaysOpen(db.closings, ...dates);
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
