import type { QueryClient } from "@tanstack/react-query";

import type { IsoDate } from "@chagok/contracts";

import { resolveClosingDate } from "../model/cash";
import { closingQueries } from "./closing.queries";

/**
 * 서버 `page.tsx`가 부르는 마감 화면의 prefetch (RENDERING 1). `?date=`를 오늘 기준으로 정리한 날짜를 돌려줘요
 * (화면이 같은 날짜·같은 키로 읽어야 hydrate돼요).
 */
export async function prefetchClosingScreen(
  queryClient: QueryClient,
  rawDate: string | undefined,
  today: IsoDate,
): Promise<IsoDate> {
  const date = resolveClosingDate(rawDate, today);
  await queryClient.prefetchQuery(closingQueries.status(date));
  return date;
}
