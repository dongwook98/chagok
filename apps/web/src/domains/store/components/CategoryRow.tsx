"use client";

import { ChevronDown, ChevronUp, Pencil, Trash2 } from "lucide-react";

import type { ExpenseCategory } from "@chagok/contracts";

import { SETTINGS } from "@/shared/config";
import { Badge } from "@/shared/ui";

const ICON_BUTTON =
  "duration-fast flex size-11 shrink-0 items-center justify-center rounded-control text-text-sub transition-colors ease-standard hover:bg-surface-sunken hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:text-text-disabled disabled:hover:bg-transparent aria-disabled:cursor-not-allowed aria-disabled:text-text-disabled aria-disabled:hover:bg-transparent";

type CategoryRowProps = {
  category: ExpenseCategory;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  /** 마지막 하나라서 삭제할 수 없을 때, 이유를 담은 요소의 id */
  lastReasonId?: string;
  onMove: (direction: "up" | "down") => void;
  onRename: () => void;
  onDelete: () => void;
};

/** 카테고리 한 줄: 이름(+ "기본" 배지)과 위·아래·수정·삭제 아이콘 버튼. 버튼은 `data-action`으로 포커스를 찾아가요 */
export function CategoryRow({
  category,
  index,
  isFirst,
  isLast,
  lastReasonId,
  onMove,
  onRename,
  onDelete,
}: CategoryRowProps) {
  const { name } = category;
  return (
    <li
      data-row-index={index}
      data-row-id={category.id}
      className="flex items-center gap-1 py-1 first:pt-0 last:pb-0"
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className="truncate text-body-strong text-text">{name}</span>
        {category.isDefault ? <Badge tone="neutral">{SETTINGS.defaultBadge}</Badge> : null}
      </div>
      <button
        type="button"
        data-action="up"
        aria-label={SETTINGS.category.moveUp(name)}
        disabled={isFirst}
        onClick={() => onMove("up")}
        className={ICON_BUTTON}
      >
        <ChevronUp className="size-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        data-action="down"
        aria-label={SETTINGS.category.moveDown(name)}
        disabled={isLast}
        onClick={() => onMove("down")}
        className={ICON_BUTTON}
      >
        <ChevronDown className="size-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        data-action="rename"
        aria-label={SETTINGS.category.rename(name)}
        onClick={onRename}
        className={ICON_BUTTON}
      >
        <Pencil className="size-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        data-action="delete"
        aria-label={SETTINGS.category.delete(name)}
        aria-disabled={lastReasonId ? true : undefined}
        aria-describedby={lastReasonId}
        onClick={() => {
          if (!lastReasonId) onDelete();
        }}
        className={ICON_BUTTON}
      >
        <Trash2 className="size-5" aria-hidden="true" />
      </button>
    </li>
  );
}
