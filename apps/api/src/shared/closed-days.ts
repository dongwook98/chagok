import type { Closing, IsoDate } from "@chagok/contracts";
import { checkDaysOpen } from "@chagok/domain";

import type { PrismaClient } from "../generated/prisma/client";
import { closingFromRow } from "./closing.mapper";
import { unwrap } from "./domain-error";
import { businessDateToDate } from "./serialize";

/**
 * 마감한(`closed`) 날이 `dates` 중 하나라도 있으면 `DAY_CLOSED`를 던져요 (규칙은 domain의 `checkDaysOpen`).
 * 다시 연 날(`reopened`)과 기록 없는 날은 통과해요. 날짜를 옮기는 변경은 원래 날짜와 새 날짜를 모두 넘겨요.
 * 변경과 같은 트랜잭션 클라이언트를 넘겨서 확인과 쓰기가 한 흐름이 되게 해요.
 */
export async function assertDaysOpen(
  db: Pick<PrismaClient, "dailyClosing">,
  storeId: string,
  ...dates: IsoDate[]
): Promise<void> {
  const rows = await db.dailyClosing.findMany({
    where: { storeId, status: "closed", businessDate: { in: dates.map(businessDateToDate) } },
  });
  const closings: Closing[] = rows.map(closingFromRow);
  unwrap(checkDaysOpen(closings, ...dates));
}
