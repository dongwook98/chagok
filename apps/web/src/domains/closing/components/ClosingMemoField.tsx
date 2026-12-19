import { type ComponentProps, useId } from "react";

import { CLOSING } from "@/shared/config";

const MAX = 200;

type ClosingMemoFieldProps = Omit<ComponentProps<"textarea">, "value"> & {
  value: string;
  /** 라벨은 카드 제목(h2 "메모")이에요 */
  labelledBy: string;
  error?: string;
};

/** 메모 카드의 입력 (선택, 200자). 글자 수와 오류를 `aria-describedby`로 연결해요 */
export function ClosingMemoField({
  value,
  labelledBy,
  error,
  readOnly,
  ...props
}: ClosingMemoFieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <textarea
        id={id}
        rows={3}
        value={value}
        readOnly={readOnly}
        maxLength={MAX}
        placeholder={readOnly ? undefined : CLOSING.noteHelp}
        aria-labelledby={labelledBy}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-count${error ? ` ${id}-error` : ""}`}
        className="resize-none rounded-control bg-surface-sunken px-4 py-3 text-body text-text placeholder:text-text-disabled read-only:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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
