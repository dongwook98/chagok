import { type ComponentProps, useId } from "react";

import { cn } from "../lib";

type TextFieldProps = Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** 필드 아래 오류 문구 (`VAL.*`). 있으면 `aria-invalid` + `aria-describedby`로 연결돼요 */
  error?: string;
  /** 오류 아래 보조 설명 */
  hint?: string;
  /** 라벨을 화면에서 숨기고 스크린 리더에만 읽혀요 (행 안, 추가 입력처럼 맥락이 이미 보일 때) */
  hideLabel?: boolean;
};

/** 한 줄 글자 입력. 라벨·오류·도움말을 연결해 줘요 (`MoneyField`와 같은 높이·모양) */
export function TextField({
  label,
  value,
  onChange,
  error,
  hint,
  hideLabel,
  className,
  id: idProp,
  ...props
}: TextFieldProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ");
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={cn("text-label text-text-sub", hideLabel && "sr-only")}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={cn(
          "h-14 w-full min-w-0 rounded-control bg-surface-sunken px-4 text-body text-text outline-none placeholder:text-text-sub disabled:text-text-disabled",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          error && "outline-2 outline-offset-0 outline-danger",
          className,
        )}
        {...props}
      />
      {error ? (
        <p id={errorId} className="text-caption text-danger">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className="text-caption text-text-sub">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
