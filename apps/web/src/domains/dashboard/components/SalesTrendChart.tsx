"use client";

import dynamic from "next/dynamic";

import { LoadingState } from "@/shared/ui";

import type { TrendBar } from "../model/trend";

const CHART_HEIGHT = 224;

/** Recharts는 무거워서 차트가 필요할 때만 불러와요 (PITFALLS 2). 로딩 자리의 높이를 차트와 같게 둬요 */
const AmountBarChart = dynamic(() => import("@/shared/chart").then((m) => m.AmountBarChart), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center" style={{ height: CHART_HEIGHT }}>
      <LoadingState />
    </div>
  ),
});

export function SalesTrendChart({ bars, ariaLabel }: { bars: TrendBar[]; ariaLabel: string }) {
  return <AmountBarChart data={bars} ariaLabel={ariaLabel} height={CHART_HEIGHT} />;
}
