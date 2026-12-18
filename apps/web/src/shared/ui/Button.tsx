import { LoaderCircle } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes } from "react";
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

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading = false, disabled, className, children, type = "button", ...props },
  ref,
) {
  const isDisabled = disabled || loading;
  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-control transition-colors duration-fast ease-standard",
        "disabled:cursor-not-allowed disabled:bg-surface-sunken disabled:text-text-disabled",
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
});
