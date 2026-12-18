"use client";

import { Plus } from "lucide-react";
import { type ComponentProps, useId, useState } from "react";

import { SALES } from "@/shared/config";

type SaleMemoFieldProps = Omit<ComponentProps<"textarea">, "value"> & {
  value: string;
  error?: string;
  /** 처음부터 펼칠지 (수정할 때 메모가 있으면) */
  defaultOpen: boolean;
};

const MAX = 200;

/** "+ 메모 추가"를 누르면 펼쳐지는 메모 (≤ 200자, 카운터 `caption`). 열리면 OS 키보드를 쓰고 키패드는 숨겨요 */
export function SaleMemoField({
  value,
  error,
  defaultOpen,
  readOnly,
  ...props
}: SaleMemoFieldProps) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  if (!open)
    return readOnly ? null : (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="duration-fast flex h-11 items-center gap-1.5 self-start rounded-control px-2 text-label text-primary transition-colors hover:bg-surface-sunken"
      >
        <Plus className="size-4" aria-hidden="true" />
        {SALES.form.addMemo}
      </button>
    );
  return (
    <div className="flex flex-col gap-1.5 px-2">
      <label htmlFor={id} className="text-label text-text-sub">
        {SALES.form.memo}
      </label>
      <textarea
        id={id}
        rows={2}
        value={value}
        readOnly={readOnly}
        placeholder={SALES.form.memoPlaceholder}
        // 펼친 직후 바로 쓸 수 있게 (사용자가 "메모 추가"를 눌렀을 때만 펼쳐져요)
        autoFocus={!defaultOpen}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-count${error ? ` ${id}-error` : ""}`}
        className="resize-none rounded-control bg-surface-sunken px-4 py-3 text-body text-text placeholder:text-text-disabled focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        {...props}
      />
      <div className="flex justify-between gap-2 text-caption">
        <span id={`${id}-error`} className="text-danger">
          {error}
        </span>
        <span id={`${id}-count`} className="num text-text-sub">
          {value.length}/{MAX}
        </span>
      </div>
    </div>
  );
}
