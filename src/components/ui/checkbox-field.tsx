"use client";

import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/shadcn/field";
import { Checkbox } from "@/components/ui/shadcn/checkbox";

type CheckboxFieldProps = {
  id: string;
  name?: string;
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
};

export function CheckboxField({
  id,
  name,
  label,
  hint,
  checked,
  disabled,
  onCheckedChange,
}: CheckboxFieldProps) {
  const descriptionId = hint ? `${id}-hint` : undefined;

  return (
    <Field orientation="horizontal" className="items-start gap-3">
      <Checkbox
        id={id}
        name={name}
        checked={checked}
        disabled={disabled}
        aria-describedby={descriptionId}
        onCheckedChange={(nextChecked) => onCheckedChange(nextChecked === true)}
        className="mt-0.5"
      />
      <div className="grid gap-1">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {hint ? (
          <FieldDescription id={descriptionId}>{hint}</FieldDescription>
        ) : null}
      </div>
    </Field>
  );
}
