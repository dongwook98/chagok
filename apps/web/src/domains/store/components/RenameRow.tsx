"use client";

import { Check, X } from "lucide-react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";

import type { ExpenseCategory } from "@chagok/contracts";

import { SETTINGS } from "@/shared/config";
import { TextField } from "@/shared/ui";

type RenameRowProps = {
  category: ExpenseCategory;
  pending: boolean;
  /** 검증·서버 오류 (이름 중복 등). 입력하면 카드가 지워요 */
  error?: string;
  /** 이름이 같으면 부르지 않고 바로 닫아요 */
  onSubmit: (name: string) => void;
  onCancel: () => void;
  onEdit: () => void;
};

const ICON_BUTTON =
  "flex size-11 shrink-0 items-center justify-center rounded-control text-text-sub hover:bg-surface-sunken hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/** 인라인 이름 수정: 열리면 입력창으로 포커스, Enter 저장 · Esc 취소 (모바일은 저장·취소 버튼도 있어요) */
export function RenameRow({
  category,
  pending,
  error,
  onSubmit,
  onCancel,
  onEdit,
}: RenameRowProps) {
  const [value, setValue] = useState(category.name);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onCancel();
    } else if (event.key === "Enter") {
      event.preventDefault();
      onSubmit(value);
    }
  }

  return (
    <li data-row-id={category.id} className="flex items-start gap-1 py-1 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <TextField
          ref={inputRef}
          label={SETTINGS.label.renameCategory}
          hideLabel
          value={value}
          onChange={(next) => {
            setValue(next);
            onEdit();
          }}
          onKeyDown={handleKeyDown}
          error={error}
          disabled={pending}
          autoComplete="off"
        />
      </div>
      <button
        type="button"
        aria-label={SETTINGS.category.saveRename(category.name)}
        disabled={pending}
        onClick={() => onSubmit(value)}
        className={`${ICON_BUTTON} mt-1.5`}
      >
        <Check className="size-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label={SETTINGS.category.cancelRename(category.name)}
        disabled={pending}
        onClick={onCancel}
        className={`${ICON_BUTTON} mt-1.5`}
      >
        <X className="size-5" aria-hidden="true" />
      </button>
    </li>
  );
}
