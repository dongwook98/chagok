import type { Dashboard, IsoDate } from "@chagok/contracts";

import { formatKoreanDate, formatManWon, formatShortDate, formatWon } from "@/shared/lib";

export type TrendPoint = Dashboard["salesTrend"][number];

/** 30일 구간은 오늘부터 5일 간격으로만 축 라벨을 보여줘요 (오늘 라벨은 항상 있어요). 7일은 매일 */
const LONG_RANGE_DAYS = 7;
const LONG_RANGE_LABEL_STEP = 5;

export type TrendBar = {
  id: string;
  axisLabel: string;
  value: number;
  valueLabel?: string;
  highlighted: boolean;
  ariaLabel: string;
  tooltipTitle: string;
};

/** 구간 합계. 서버가 내려준 일별 값의 합이에요 (UI 표시용 파생 값) */
export function sumTrend(points: readonly TrendPoint[]): number {
  return points.reduce((sum, point) => sum + point.total, 0);
}

/** 매출이 하루라도 있으면 true. 전부 0이면 차트 대신 빈 상태를 보여줘요 */
export function hasTrendSales(points: readonly TrendPoint[]): boolean {
  return points.some((point) => point.total > 0);
}

/** 추이 → 차트 막대. `today`만 강조하고 값 라벨("48만")을 붙여요. 구간 길이(7·30)로 라벨 간격을 정해요 */
export function toTrendBars(points: readonly TrendPoint[], today: IsoDate): TrendBar[] {
  const step = points.length > LONG_RANGE_DAYS ? LONG_RANGE_LABEL_STEP : 1;
  const last = points.length - 1;
  return points.map((point, index) => {
    const isToday = point.date === today;
    const title = formatKoreanDate(point.date);
    return {
      id: point.date,
      axisLabel: (last - index) % step === 0 ? formatShortDate(point.date) : "",
      value: point.total,
      valueLabel: isToday ? formatManWon(point.total) : undefined,
      highlighted: isToday,
      ariaLabel: `${title} ${formatWon(point.total)}`,
      tooltipTitle: title,
    };
  });
}
