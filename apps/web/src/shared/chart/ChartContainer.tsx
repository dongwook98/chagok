"use client";

import type { CSSProperties, ReactNode } from "react";
import { ResponsiveContainer } from "recharts";

import { cn } from "../lib";

/** 시리즈 이름 → 차곡 색 토큰 (CSS 변수 이름, 예: `--primary`). hex는 쓰지 않아요. */
export type ChartConfig = Record<string, { label: string; token: string }>;

type ChartContainerProps = {
  config: ChartConfig;
  /** 고정 높이(px). 로딩 자리와 같게 해서 레이아웃이 튀지 않게 해요 */
  height: number;
  className?: string;
  children: ReactNode;
};

/**
 * shadcn `ChartContainer` 방식: 시리즈 색을 `--color-<key>` CSS 변수로 내려주고 막대는 `var(--color-<key>)`로 칠해요.
 * Recharts 기본 포커스 윤곽과 SVG 배경은 끄고, 접근성은 `AmountBarChart`가 직접 맡아요.
 */
export function ChartContainer({ config, height, className, children }: ChartContainerProps) {
  const vars = Object.fromEntries(
    Object.entries(config).map(([key, { token }]) => [`--color-${key}`, `var(${token})`]),
  );
  return (
    <div
      className={cn("w-full [&_.recharts-surface]:outline-none", className)}
      style={{ height, ...vars } as CSSProperties}
    >
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}
