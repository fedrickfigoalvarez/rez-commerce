import type { ComponentProps } from "react";

type CheckboxFieldProps = ComponentProps<"input"> & {
  id: string;
  label: string;
  hint?: string;
};

export function CheckboxField({
  id,
  label,
  hint,
  className,
  ...inputProps
}: CheckboxFieldProps) {
  return (
    <div>
      <label
        htmlFor={id}
        className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground"
      >
        <input
          id={id}
          type="checkbox"
          className={`h-4 w-4 rounded-sm border-border accent-accent ${className ?? ""}`}
          {...inputProps}
        />
        {label}
      </label>
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
    </div>
  );
}
