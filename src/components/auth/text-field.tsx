import type { ComponentProps } from "react";

type TextFieldProps = ComponentProps<"input"> & {
  id: string;
  label: string;
  error?: string;
  hint?: string;
};

export function TextField({
  id,
  label,
  error,
  hint,
  className,
  ...inputProps
}: TextFieldProps) {
  const descriptionId = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-medium text-[#242321]"
      >
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={descriptionId}
        className={`mt-1.5 min-h-11 w-full rounded-sm border border-[#E8E5DF] bg-white px-3 py-2.5 text-sm text-[#242321] outline-none transition placeholder:text-[#77736D] focus:border-[#8A6A4F] focus:ring-2 focus:ring-[#8A6A4F]/20 disabled:cursor-not-allowed disabled:bg-[#FAF9F6] disabled:text-[#77736D] aria-invalid:border-[#B33A32] ${className ?? ""}`}
        {...inputProps}
      />
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-[#B33A32]">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-[#77736D]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
