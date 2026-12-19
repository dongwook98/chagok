"use client";

import { Check } from "lucide-react";
import type { Ref } from "react";

import { cn } from "@/shared/lib";
import { MoneyField } from "@/shared/ui";

type SaleAmountRowProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  onBlur: () => void;
  /** 키패드가 입력할 행 (모바일). `bg-primary-tint` + 체크 표시 (색만으로 구분하지 않아요) */
  active: boolean;
  onActivate: () => void;
  error?: string;
  readOnly?: boolean;
  ref?: Ref<HTMLInputElement>;
};

/** 결제수단 한 줄: 왼쪽 라벨, 오른쪽 금액 (`MoneyField`가 모바일 키패드 / ≥768 직접 입력을 정해요) */
export function SaleAmountRow({
  label,
  value,
  onChange,
  onBlur,
  active,
  onActivate,
  error,
  readOnly,
  ref,
}: SaleAmountRowProps) {
  return (
    <div
      aria-current={active ? "true" : undefined}
      onFocus={onActivate}
      className={cn(
        "duration-fast flex items-center gap-3 rounded-control px-2 py-1 transition-colors ease-standard",
        active && "bg-primary-tint",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex w-20 shrink-0 items-center gap-1 text-label",
          active ? "text-primary" : "text-text-sub",
        )}
      >
        {active ? <Check className="size-4" /> : null}
        {label}
      </span>
      <div className="min-w-0 flex-1">
        <MoneyField
          ref={ref}
          label={label}
          hideLabel
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          error={error}
          readOnly={readOnly}
        />
      </div>
    </div>
  );
}
