"use client";

import { createContext, type KeyboardEvent, useContext, useMemo, useState } from "react";
import { Bar, BarChart, XAxis, YAxis } from "recharts";

import { Amount } from "../ui";
import { barPath } from "./bar-path";
import { type ChartConfig, ChartContainer } from "./ChartContainer";
import { useReducedMotion } from "./use-reduced-motion";

export type AmountBarDatum = {
  id: string;
  /** X축 라벨. 빈 문자열이면 그 막대 아래는 비워요 (30일은 5일 간격) */
  axisLabel: string;
  /** 막대 높이가 되는 금액(원). 0이면 높이 0 */
  value: number;
  /** 막대 위에 붙는 값 라벨 (예: "48만"). 강조 막대에만 써요 */
  valueLabel?: string;
  /** 강조 막대 (오늘). 색 `primary`, 축 라벨 굵게 */
  highlighted?: boolean;
  /** 막대의 접근성 이름. 예) "12월 18일 (금) 482,000원" */
  ariaLabel: string;
  /** 툴팁 첫 줄. 예) "12월 18일 (금)" */
  tooltipTitle: string;
};

type AmountBarChartProps = {
  /** 렌더마다 새 배열을 넘기면 Recharts가 막대를 다시 만들어요. `useMemo`로 안정된 참조를 넘겨요 */
  data: AmountBarDatum[];
  /** 차트 전체의 접근성 이름 */
  ariaLabel: string;
  height: number;
};

const CONFIG: ChartConfig = {
  past: { label: "지난 날", token: "--primary-tint" },
  highlight: { label: "오늘", token: "--primary" },
};

/** 막대 사이 간격 비율. 보이지 않는 포커스 영역을 막대 칸 너비로 넓힐 때 써요 */
const CATEGORY_GAP = 0.25;
const TOOLTIP_WIDTH_REM = 8;
/** 오른쪽 여백: 30일처럼 막대가 촘촘할 때 오늘 막대의 값·축 라벨이 가장자리에서 잘리지 않게 해요 */
const MARGIN = { top: 24, right: 20, bottom: 0, left: 0 } as const;
const AXIS_HEIGHT = 32;
/** 포커스 링(`stroke-2` = 2px)이 SVG 밖으로 잘리지 않게 안쪽으로 들이는 양 (선 굵기의 절반) */
const RING_INSET = 1;
const AXIS_LINE = { stroke: "var(--border)", strokeWidth: 1 } as const;
const Y_DOMAIN: [number, "dataMax"] = [0, "dataMax"];

type ChartState = {
  data: AmountBarDatum[];
  height: number;
  tabStop: number;
  onActivate: (index: number | null) => void;
  onFocusBar: (index: number) => void;
};

/**
 * 막대·축 라벨은 Recharts가 `shape`·`tick`으로 부르는 함수라서, 함수 모양이 렌더마다 바뀌면 막대가 통째로 다시 만들어져
 * 포커스를 잃어요. 그래서 함수는 모듈 수준에서 고정하고, 바뀌는 값(활성 막대 등)은 context로 읽어요.
 */
const ChartStateContext = createContext<ChartState | null>(null);

function useChartState(): ChartState {
  const state = useContext(ChartStateContext);
  if (!state) throw new Error("AmountBarChart 안에서만 쓸 수 있어요");
  return state;
}

type ShapeProps = { x?: number; y?: number; width?: number; height?: number; index?: number };

function BarShape({ x = 0, y = 0, width = 0, height: barHeight = 0, index = 0 }: ShapeProps) {
  const { data, height, tabStop, onActivate, onFocusBar } = useChartState();
  const datum = data[index];
  if (!datum) return null;
  const lastIndex = data.length - 1;
  const hitWidth = width / (1 - CATEGORY_GAP);
  const hitX = x - (hitWidth - width) / 2;

  function handleKeyDown(event: KeyboardEvent<SVGGElement>) {
    const target =
      event.key === "ArrowRight"
        ? Math.min(index + 1, lastIndex)
        : event.key === "ArrowLeft"
          ? Math.max(index - 1, 0)
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? lastIndex
              : null;
    if (target === null) return;
    event.preventDefault();
    const bars = event.currentTarget.closest("svg")?.querySelectorAll<SVGGElement>("[data-bar]");
    bars?.[target]?.focus();
  }

  return (
    <g
      data-bar=""
      role="img"
      aria-label={datum.ariaLabel}
      tabIndex={index === tabStop ? 0 : -1}
      className="group outline-none"
      onFocus={() => onFocusBar(index)}
      onBlur={() => onActivate(null)}
      onMouseEnter={() => onActivate(index)}
      onMouseLeave={() => onActivate(null)}
      onClick={() => onActivate(index)}
      onKeyDown={handleKeyDown}
    >
      <rect x={hitX} y={0} width={hitWidth} height={height} className="fill-transparent" />
      <path
        d={barPath(x, y, width, barHeight)}
        fill={datum.highlighted ? "var(--color-highlight)" : "var(--color-past)"}
      />
      {datum.valueLabel ? (
        <text
          x={x + width / 2}
          y={y}
          dy="-0.4em"
          textAnchor="middle"
          className="fill-text text-caption font-semibold"
        >
          {datum.valueLabel}
        </text>
      ) : null}
      <rect
        x={hitX}
        y={RING_INSET}
        width={hitWidth}
        height={height - RING_INSET * 2}
        style={{ rx: "var(--radius-control)" }}
        className="fill-none stroke-transparent stroke-2 group-focus-visible:stroke-primary"
      />
    </g>
  );
}

function renderBarShape(props: ShapeProps) {
  return <BarShape {...props} />;
}

type TickProps = {
  x?: number | string;
  y?: number | string;
  index?: number;
  payload?: { value?: string | number };
};

function AxisTick({ x = 0, y = 0, index = 0, payload }: TickProps) {
  const { data } = useChartState();
  if (!payload?.value) return null;
  return (
    <text
      x={Number(x)}
      y={Number(y) + 16}
      textAnchor="middle"
      className={
        data[index]?.highlighted ? "fill-text text-body-strong" : "fill-text-sub text-caption"
      }
    >
      {payload.value}
    </text>
  );
}

function renderTick(props: TickProps) {
  return <AxisTick {...props} />;
}

/**
 * 금액 막대 차트 (shadcn chart 방식의 Recharts, 차곡 토큰으로 칠해요).
 * - 막대마다 포커스 가능 (roving tabindex, ←/→/Home/End), 호버·포커스·탭에서 툴팁
 * - Recharts 기본 accessibilityLayer 대신 막대 하나하나가 `aria-label`을 가져요 (0원인 날도 포커스돼요)
 * - Recharts 모듈이 무거워서 쓰는 쪽에서 `next/dynamic`으로 불러요 (PITFALLS 2)
 */
export function AmountBarChart({ data, ariaLabel, height }: AmountBarChartProps) {
  const reducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  // 포커스했던 막대는 그 data에 대해서만 기억해요: 구간이 바뀌어 data가 새로 오면 오늘(마지막) 막대로 돌아가요
  const [lastFocused, setLastFocused] = useState<{ data: AmountBarDatum[]; index: number } | null>(
    null,
  );
  const lastIndex = data.length - 1;
  const tabStop = lastFocused?.data === data ? Math.min(lastFocused.index, lastIndex) : lastIndex;
  const active = activeIndex === null ? undefined : data[activeIndex];

  const state = useMemo<ChartState>(
    () => ({
      data,
      height,
      tabStop,
      onActivate: setActiveIndex,
      onFocusBar: (index) => {
        setActiveIndex(index);
        setLastFocused({ data, index });
      },
    }),
    [data, height, tabStop],
  );

  return (
    <ChartStateContext value={state}>
      <div role="group" aria-label={ariaLabel} className="relative">
        <ChartContainer config={CONFIG} height={height}>
          <BarChart
            data={data}
            margin={MARGIN}
            barCategoryGap={`${CATEGORY_GAP * 100}%`}
            accessibilityLayer={false}
            tabIndex={-1}
          >
            <XAxis
              dataKey="axisLabel"
              interval={0}
              tickLine={false}
              axisLine={AXIS_LINE}
              height={AXIS_HEIGHT}
              tick={renderTick}
            />
            <YAxis hide domain={Y_DOMAIN} />
            <Bar
              dataKey="value"
              shape={renderBarShape}
              isAnimationActive={!reducedMotion}
              animationDuration={250}
            />
          </BarChart>
        </ChartContainer>
        {active && activeIndex !== null ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 rounded-control bg-surface px-3 py-2 shadow-overlay"
            style={{
              width: `${TOOLTIP_WIDTH_REM}rem`,
              left: `clamp(0px, calc(${MARGIN.left}px + (100% - ${MARGIN.left + MARGIN.right}px) * ${(activeIndex + 0.5) / data.length} - ${TOOLTIP_WIDTH_REM / 2}rem), calc(100% - ${TOOLTIP_WIDTH_REM}rem))`,
            }}
          >
            <p className="text-caption text-text-sub">{active.tooltipTitle}</p>
            <Amount value={active.value} className="text-body-strong" />
          </div>
        ) : null}
      </div>
    </ChartStateContext>
  );
}
