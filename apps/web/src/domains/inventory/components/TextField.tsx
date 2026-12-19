import { type ComponentProps, useId } from "react";

import { cn } from "@/shared/lib";

type TextFieldProps = Omit<ComponentProps<"input">, "id"> & {
  label: string;
  /** 필드 오류 (`VAL.*`). 있으면 `aria-invalid` + `aria-describedby`로 연결돼요 */
  error?: string;
  /** 입력 오른쪽 끝 보조 글자 (단위 등, 장식) */
  suffix?: string;
  /** 숫자 입력이면 `tabular-nums`(`num`) */
  numeric?: boolean;
};

/**
 * 재고 폼의 한 줄 입력 (품목 검색·이름·수량). `MoneyField`와 같은 모양(`h-14`, `surface-sunken`)이에요.
 * 지금은 재고 도메인만 쓰고, 다른 도메인이 필요해지면 `shared/ui`로 옮겨요 (STRUCTURE).
 */
export function TextField({
  label,
  error,
  suffix,
  numeric,
  className,
  ref,
  ...props
}: TextFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-label text-text-sub">
        {label}
      </label>
      <div
        className={cn(
          "flex h-14 items-center gap-2 rounded-control bg-surface-sunken px-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary",
          error && "outline-2 outline-offset-0 outline-danger",
        )}
      >
        <input
          ref={ref}
          id={id}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            "min-w-0 flex-1 bg-transparent text-body text-text outline-none placeholder:text-text-disabled",
            numeric && "num",
          )}
          {...props}
        />
        {suffix ? (
          <span aria-hidden="true" className="shrink-0 text-body text-text-sub">
            {suffix}
          </span>
        ) : null}
      </div>
      {error ? (
        <p id={errorId} className="text-caption text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
