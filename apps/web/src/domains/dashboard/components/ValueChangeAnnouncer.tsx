import { useEffect, useRef } from "react";

import { ANNOUNCE } from "@/shared/config";
import { formatWon } from "@/shared/lib";

import { useDashboard } from "../hooks/use-dashboard";

type Today = { date: string; range: number; sales: number; expenses: number };

/**
 * 오늘 매출·지출이 바뀌면 스크린 리더에 알려요 (`role="status"`, DASHBOARD 13).
 * 첫 로드와 날짜·구간이 바뀐 직후는 읽지 않고(캐시된 구간으로 돌아올 때 옛 값을 읽지 않도록),
 * 같은 날·같은 구간에서 값이 달라졌을 때만 읽어요
 * (입력 mutation이 대시보드를 무효화해서 새 값이 들어오는 경우).
 *
 * 이 effect는 파생 값을 state에 복사하지 않아요. 이전 값은 ref에 두고, 바뀐 문구는 라이브 영역 DOM에
 * 직접 써서 스크린 리더(외부 시스템)에 전달해요. 그래서 state·렌더를 거치지 않고, 규칙의 예외인
 * "외부 시스템과 동기화"에 해당해요 (HOOKS 3).
 */
export function ValueChangeAnnouncer() {
  const {
    data: { date, sales, expenses },
    range,
  } = useDashboard((d) => ({ date: d.date, sales: d.today.sales, expenses: d.today.expenses }));
  const previous = useRef<Today | null>(null);
  const region = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const before = previous.current;
    previous.current = { date, range, sales, expenses };
    if (!before || before.date !== date || before.range !== range || !region.current) return;
    const messages: string[] = [];
    if (before.sales !== sales) messages.push(ANNOUNCE.todaySales(formatWon(sales)));
    if (before.expenses !== expenses) messages.push(ANNOUNCE.todayExpenses(formatWon(expenses)));
    if (messages.length > 0) region.current.textContent = messages.join(". ");
  }, [date, range, sales, expenses]);

  return <p ref={region} role="status" aria-live="polite" className="sr-only" />;
}
