import type { ComponentProps } from "react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "danger"
  | "danger-outline"
  | "ghost";

export type ButtonSize = "sm" | "md";

const baseClassName =
  "inline-flex items-center justify-center rounded-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60";

const variantClassNames: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-accent-foreground hover:bg-accent-strong",
  secondary:
    "border border-border bg-surface text-foreground hover:border-accent",
  danger: "bg-danger text-background hover:opacity-90",
  "danger-outline":
    "border border-danger/40 bg-surface text-danger hover:bg-danger/10",
  ghost: "text-foreground hover:bg-accent-soft",
};

const sizeClassNames: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3 py-1.5 text-xs",
  md: "min-h-11 px-4 py-2.5 text-sm",
};

export function buttonClassName(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className = "",
): string {
  return `${baseClassName} ${variantClassNames[variant]} ${sizeClassNames[size]} ${className}`;
}

type ButtonProps = ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...buttonProps
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClassName(variant, size, className)}
      {...buttonProps}
    />
  );
}
