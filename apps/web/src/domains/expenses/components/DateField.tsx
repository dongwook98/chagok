"use client";

import { type Ref, useId } from "react";

import { cn } from "@/shared/lib";

type DateFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  name?: string;
  /** 오늘 이후는 고를 수 없어요 (`VAL.date.future`) */
  max?: string;
  min?: string;
  error?: string;
  readOnly?: boolean;
  disabled?: boolean;
  ref?: Ref<HTMLInputElement>;
  className?: string;
};

/** 영업일 선택 (`<input type="date">`). 값은 `YYYY-MM-DD` 문자열 그대로예요 (DOMAIN 1) */
export function DateField({
  label,
  value,
  onChange,
  onBlur,
  name,
  max,
  min,
  error,
  readOnly,
  disabled,
  ref,
  className,
}: DateFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-label text-text-sub">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        name={name}
        type="date"
        value={value}
        max={max}
        min={min}
        readOnly={readOnly}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        className={cn(
          "num h-12 w-full min-w-0 rounded-control bg-surface-sunken px-4 text-body text-text outline-none read-only:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:text-text-disabled",
          error && "outline-2 outline-offset-0 outline-danger",
        )}
      />
      {error ? (
        <p id={errorId} className="text-caption text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
