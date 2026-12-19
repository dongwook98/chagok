import type { ActivitiesQuery, Activity, ActivityPage } from "@chagok/contracts";

import type { MockDb } from "../db";
import { fieldError, ok, type OpResult } from "./result";

const INVALID_CURSOR = "cursor가 올바르지 않아요";

type CursorPosition = { createdAt: string; id: string };

/** 최신순 (같은 시각이면 id가 큰 것이 먼저). 목업 id는 `a_<숫자>`라 숫자로 비교해요 */
function newestFirst(a: CursorPosition, b: CursorPosition): number {
  return (
    b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id, "en", { numeric: true })
  );
}

/** 클라이언트에는 불투명한 문자열이에요. api(`apps/api/src/activities`)와 같은 base64url JSON이라 서로 바꿔 써도 돼요 */
export function encodeActivityCursor({ createdAt, id }: CursorPosition): string {
  return Buffer.from(JSON.stringify({ t: createdAt, i: id }), "utf8").toString("base64url");
}

/** 잘못된 커서는 `null` */
export function decodeActivityCursor(cursor: string): CursorPosition | null {
  if (!/^[A-Za-z0-9_-]+$/.test(cursor)) return null;
  let value: unknown;
  try {
    value = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const { t, i } = value as { t?: unknown; i?: unknown };
  if (typeof t !== "string" || typeof i !== "string" || i.length === 0) return null;
  const parsed = new Date(t);
  // 같은 ISO 문자열로 되돌아오는 값만 받아요 (api와 같은 기준)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString() !== t) return null;
  return { createdAt: t, id: i };
}

/**
 * `GET /activities` (API-SPEC 11): 최신순 한 페이지. 커서는 마지막 기록의 `(createdAt, id)`라서
 * 같은 시각의 기록이 많아도 중복·누락 없이 이어져요. 잘못된 커서는 `VALIDATION_ERROR`(경로 `cursor`).
 */
export function listActivities(
  db: MockDb,
  { limit, cursor }: ActivitiesQuery,
): OpResult<ActivityPage> {
  const after = cursor === undefined ? undefined : decodeActivityCursor(cursor);
  if (cursor !== undefined && after === null) {
    return fieldError("cursor", INVALID_CURSOR);
  }
  const sorted: Activity[] = [...db.activities].sort(newestFirst);
  const rest = after ? sorted.filter((activity) => newestFirst(after, activity) < 0) : sorted;
  const items = rest.slice(0, limit);
  const last = items.at(-1);
  return ok({
    items,
    nextCursor: rest.length > limit && last ? encodeActivityCursor(last) : null,
  });
}
