import { type ComponentProps, type ReactNode, useId } from "react";

import { cn } from "@/shared/lib";

type AuthTextFieldProps = Omit<ComponentProps<"input">, "id"> & {
  label: string;
  error?: string;
  /** 라벨 옆 보조 문구 (예: "8자 이상") */
  hint?: string;
  /** 입력 오른쪽 안에 들어가는 버튼 (비밀번호 보기) */
  trailing?: ReactNode;
};

/**
 * 로그인·가입 입력 (AUTH 2). 라벨은 항상 보이고(placeholder로 대신하지 않아요), 높이 48, `bg-surface-sunken`.
 * 오류는 `aria-invalid` + `aria-describedby`로 입력에 연결해요. `scroll-mb`는 소프트 키보드가 열려도 아래가 보이게 해요.
 */
export function AuthTextField({
  label,
  error,
  hint,
  trailing,
  className,
  ...props
}: AuthTextFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ");
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-label text-text">
          {label}
        </label>
        {hint ? (
          <span id={hintId} className="text-caption text-text-sub">
            {hint}
          </span>
        ) : null}
      </div>
      <div className="relative">
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn(
            "duration-fast h-12 w-full scroll-mb-32 rounded-control bg-surface-sunken px-4 text-body text-text transition-colors ease-standard placeholder:text-text-disabled",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
            "read-only:text-text-sub aria-invalid:outline-2 aria-invalid:outline-danger",
            trailing && "pr-14",
            className,
          )}
          {...props}
        />
        {trailing ? (
          <div className="absolute inset-y-0 right-0 flex items-center">{trailing}</div>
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
