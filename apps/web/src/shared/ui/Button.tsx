import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";

import { cn } from "../lib";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "lg" | "md" | "sm";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-pressed",
  secondary: "bg-surface-sunken text-text hover:bg-border active:bg-border",
  ghost: "bg-transparent text-text-sub hover:bg-surface-sunken active:bg-surface-sunken",
  danger: "bg-danger text-surface hover:opacity-90 active:opacity-80",
};

const SIZES: Record<ButtonSize, string> = {
  lg: "h-14 px-6 text-body-strong",
  md: "h-12 px-5 text-body-strong",
  sm: "h-10 px-4 text-label",
};

/** React 19: `ref`는 일반 prop이라 ComponentProps에 포함돼요 (forwardRef 불필요). */
export type ButtonProps = ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn(
        "rounded-control duration-fast ease-standard inline-flex items-center justify-center gap-2 transition-colors",
        "disabled:bg-surface-sunken disabled:text-text-disabled disabled:cursor-not-allowed",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {loading ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
