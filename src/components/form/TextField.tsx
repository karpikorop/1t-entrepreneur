"use client";

import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ComponentProps, useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { Field, type FieldProps } from "./Field";

type InputProps = Omit<ComponentProps<"input">, "value" | "onChange" | "id" | "required" | "className">;
type TextareaProps = Omit<ComponentProps<"textarea">, "value" | "onChange" | "id" | "required" | "className">;

export interface TextValue {
  value: string;
  onChange: (value: string) => void;
}

export interface TextFieldProps extends FieldProps, InputProps {
  align?: "left" | "right";
}

function splitFieldProps<Props extends FieldProps>({
  label,
  description,
  error,
  required,
  className,
  ...control
}: Props) {
  return { field: { label, description, error, required, className }, control };
}

export function TextField({ value, onChange, align, ...props }: TextFieldProps & TextValue) {
  const { field, control } = splitFieldProps(props);

  return (
    <Field {...field}>
      {(fieldControl) => (
        <Input
          {...control}
          {...fieldControl}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          className={cn(align === "right" && "text-right tabular-nums")}
        />
      )}
    </Field>
  );
}

export type PasswordFieldProps = Omit<TextFieldProps, "type" | "align">;

export function PasswordField({ value, onChange, ...props }: PasswordFieldProps & TextValue) {
  const t = useTranslations("frame");
  const [visible, setVisible] = useState(false);
  const { field, control } = splitFieldProps(props);

  return (
    <Field {...field}>
      {(fieldControl) => (
        <div className="relative">
          <Input
            {...control}
            {...fieldControl}
            type={visible ? "text" : "password"}
            value={value}
            onChange={(event) => onChange(event.currentTarget.value)}
            className="pr-10"
          />
          <button
            type="button"
            tabIndex={-1}
            aria-label={t(visible ? "hidePassword" : "showPassword")}
            onClick={() => setVisible(!visible)}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      )}
    </Field>
  );
}

export type TextareaFieldProps = FieldProps & TextareaProps;

/** A text field that grows with its text. */
export function TextareaField({ value, onChange, ...props }: TextareaFieldProps & TextValue) {
  const { field, control } = splitFieldProps(props);

  return (
    <Field {...field}>
      {(fieldControl) => (
        <Textarea
          {...control}
          {...fieldControl}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      )}
    </Field>
  );
}
