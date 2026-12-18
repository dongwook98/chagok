import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "../lib";

export type ListItemIconTone = "primary" | "expense" | "warning" | "neutral";

const ICON_TONES: Record<ListItemIconTone, string> = {
  primary: "bg-primary-tint text-primary",
  expense: "bg-expense-tint text-expense",
  warning: "bg-warning-tint text-warning",
  neutral: "bg-surface-sunken text-text-sub",
};

type ListItemProps = {
  /** Lucide 아이콘 (장식이라 `aria-hidden`은 아이콘에 달아요) */
  icon: ReactNode;
  iconTone?: ListItemIconTone;
  title: string;
  description?: string;
  /** 오른쪽 끝: `Amount`, `Badge`, 시간 등 */
  trailing?: ReactNode;
  /** 있으면 행 전체가 링크예요 */
  href?: string;
  /** 있으면 행 전체가 버튼이에요 (`href`가 우선) */
  onSelect?: () => void;
};

const ROW = "flex min-h-14 w-full items-center gap-3 py-2 text-left";
const INTERACTIVE =
  "duration-fast -mx-2 rounded-control px-2 transition-colors hover:bg-surface-sunken";

/** `<ul>` 안에서 쓰는 목록 행. 구분은 헤어라인 `border`예요. */
export function ListItem({
  icon,
  iconTone = "neutral",
  title,
  description,
  trailing,
  href,
  onSelect,
}: ListItemProps) {
  const content = (
    <>
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full",
          ICON_TONES[iconTone],
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-body-strong text-text">{title}</span>
        {description ? (
          <span className="block text-caption text-text-sub">{description}</span>
        ) : null}
      </span>
      {trailing ? <span className="shrink-0">{trailing}</span> : null}
    </>
  );

  return (
    <li className="border-b border-border last:border-b-0">
      {href ? (
        <Link href={href} className={cn(ROW, INTERACTIVE)}>
          {content}
        </Link>
      ) : onSelect ? (
        <button type="button" onClick={onSelect} className={cn(ROW, INTERACTIVE)}>
          {content}
        </button>
      ) : (
        <div className={ROW}>{content}</div>
      )}
    </li>
  );
}
