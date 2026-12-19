import { DomainError } from "../shared/domain-error";

/** 커서가 가리키는 위치: 마지막으로 내려준 기록의 `(createdAt, id)` */
export type ActivityCursor = { createdAt: Date; id: string };

const INVALID = "cursor가 올바르지 않아요";

function invalidCursor(): DomainError {
  return new DomainError("VALIDATION_ERROR", INVALID, [{ path: ["cursor"], message: INVALID }]);
}

/** 클라이언트에는 불투명한 문자열이에요 (base64url JSON). 모양은 여기서만 알아요 */
export function encodeCursor({ createdAt, id }: ActivityCursor): string {
  return Buffer.from(JSON.stringify({ t: createdAt.toISOString(), i: id }), "utf8").toString(
    "base64url",
  );
}

/** 잘못된 커서는 `400 VALIDATION_ERROR`(path `cursor`)예요 */
export function decodeCursor(cursor: string): ActivityCursor {
  if (!/^[A-Za-z0-9_-]+$/.test(cursor)) throw invalidCursor();
  let value: unknown;
  try {
    value = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
  } catch {
    throw invalidCursor();
  }
  if (typeof value !== "object" || value === null) throw invalidCursor();
  const { t, i } = value as { t?: unknown; i?: unknown };
  if (typeof t !== "string" || typeof i !== "string" || i.length === 0) throw invalidCursor();
  const createdAt = new Date(t);
  // 같은 ISO 문자열로 되돌아오는 값만 받아요 (Invalid Date·다른 형식 거절)
  if (Number.isNaN(createdAt.getTime()) || createdAt.toISOString() !== t) throw invalidCursor();
  return { createdAt, id: i };
}
