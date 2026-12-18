import type { CSSProperties, SVGProps } from "react";

import { cn } from "../lib";

const BARS = [
  { x: 2.5, y: 15.75, opacity: 1, delay: "0s" },
  { x: 4.5, y: 9.5, opacity: 0.7, delay: "0.25s" },
  { x: 6.5, y: 3.25, opacity: 0.4, delay: "0.5s" },
] as const;

type StackMarkProps = Omit<SVGProps<SVGSVGElement>, "children"> & {
  /** 막대가 아래에서 위로 하나씩 나타나요 (로딩·빈 상태용). reduced-motion이면 멈춰요. */
  animated?: boolean;
};

/** 차곡 심볼: 겹쳐 쌓인 막대 3개 (24 grid). 색은 currentColor. */
export function StackMark({ animated = false, className, ...props }: StackMarkProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={cn(animated && "stack-mark-animated", className)}
      {...props}
    >
      {BARS.map((b) => (
        <rect
          key={b.y}
          x={b.x}
          y={b.y}
          width={15}
          height={5}
          rx={2}
          opacity={b.opacity}
          style={{ "--bar-opacity": b.opacity, "--bar-delay": b.delay } as CSSProperties}
        />
      ))}
    </svg>
  );
}
