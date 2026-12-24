"use client";

import { useId } from "react";
import { type Control, type FieldPath, type FieldValues, useController } from "react-hook-form";
import { Switch } from "@/components/ui/switch";
import { SelectField, type SelectFieldProps } from "./Combobox";
import {
  PasswordField,
  type PasswordFieldProps,
  TextareaField,
  type TextareaFieldProps,
  TextField,
  type TextFieldProps,
} from "./TextField";

interface Bound<Values extends FieldValues> {
  control: Control<Values>;
  name: FieldPath<Values>;
}

/** The value, the change handler and the error of one form field. An empty value is empty text. */
function useTextField<Values extends FieldValues>({ control, name }: Bound<Values>) {
  const { field, fieldState } = useController({ control, name });

  return {
    ref: field.ref,
    name: field.name,
    value: String(field.value ?? ""),
    onChange: (value: string) => field.onChange(value),
    onBlur: field.onBlur,
    error: fieldState.error?.message,
  };
}

export function FormTextField<Values extends FieldValues>({
  control,
  name,
  ...props
}: Bound<Values> & Omit<TextFieldProps, "error" | "name">) {
  return <TextField {...props} {...useTextField({ control, name })} />;
}

export function FormPasswordField<Values extends FieldValues>({
  control,
  name,
  ...props
}: Bound<Values> & Omit<PasswordFieldProps, "error" | "name">) {
  return <PasswordField {...props} {...useTextField({ control, name })} />;
}

export function FormTextareaField<Values extends FieldValues>({
  control,
  name,
  ...props
}: Bound<Values> & Omit<TextareaFieldProps, "error" | "name">) {
  return <TextareaField {...props} {...useTextField({ control, name })} />;
}

/** `emptyValue` is what the form keeps when nothing is chosen. */
export function FormSelectField<Values extends FieldValues>({
  control,
  name,
  emptyValue = null,
  ...props
}: Bound<Values> & Omit<SelectFieldProps, "error" | "value" | "onChange"> & { emptyValue?: "" | null }) {
  const { field, fieldState } = useController({ control, name });

  return (
    <SelectField
      {...props}
      value={field.value ? String(field.value) : null}
      onChange={(value) => field.onChange(value ?? emptyValue)}
      error={fieldState.error?.message}
    />
  );
}

export function FormSwitchField<Values extends FieldValues>({
  control,
  name,
  label,
  description,
}: Bound<Values> & { label: string; description?: string }) {
  const { field } = useController({ control, name });
  const id = useId();

  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border p-4">
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {description && (
          <p id={`${id}-hint`} className="mt-0.5 text-xs text-pretty text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      <Switch
        id={id}
        aria-describedby={description ? `${id}-hint` : undefined}
        checked={Boolean(field.value)}
        onCheckedChange={field.onChange}
      />
    </div>
  );
}
