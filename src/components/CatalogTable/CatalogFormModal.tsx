"use client";

import { useTranslations } from "next-intl";
import { Controller, useForm } from "react-hook-form";
import type { z } from "zod";
import { FormSelectField, FormTextField } from "@/components/form/FormFields";
import { Button } from "@/components/ui/button";
import { LabeledCheckbox } from "@/components/LabeledCheckbox";
import { FormDialog } from "@/components/FormDialog";
import { DialogFooter } from "@/components/ui/dialog";
import { translatedResolver } from "@/lib/form";
import { cn } from "@/lib/utils";
import type { CatalogField } from "./CatalogTable";

interface CatalogFormModalProps {
  title: string;
  fields: CatalogField[];
  /** Text by field accessor. A `boolean` field holds "true" or "false". */
  initialValues: Record<string, string>;
  schema: z.ZodType;
  /** A changed record cannot change the fields that are not editable. */
  isEdit: boolean;
  /** Returns `true` when the values are saved: the form closes then. */
  onSubmit: (values: Record<string, string>) => Promise<boolean>;
  onClose: () => void;
}

/** A form with one input for each field of a catalog record. */
export function CatalogFormModal({
  title,
  fields,
  initialValues,
  schema,
  isEdit,
  onSubmit,
  onClose,
}: CatalogFormModalProps) {
  const t = useTranslations("catalogs");
  const tv = useTranslations("validation");
  const { control, handleSubmit, formState } = useForm<Record<string, string>>({
    defaultValues: initialValues,
    resolver: translatedResolver(schema, tv),
  });

  const submit = handleSubmit(async (values) => {
    if (await onSubmit(values)) {
      onClose();
    }
  });

  const flags = fields.filter((field) => field.kind === "boolean");
  const inputs = fields.filter((field) => field.kind !== "boolean");
  const twoColumns = inputs.length > 4;

  return (
    <FormDialog open onClose={onClose} title={title} size={twoColumns ? "lg" : "md"}>
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <div className={cn("grid gap-4", twoColumns && "sm:grid-cols-2")}>
          {inputs.map((field, index) => {
            const isLocked = isEdit && field.editable === false;
            /** The last input of an odd number takes the whole row. */
            const isWide = twoColumns && index === inputs.length - 1 && inputs.length % 2 === 1;
            const shared = {
              control,
              name: field.accessor,
              label: field.title,
              required: field.required,
              disabled: isLocked,
              description: isLocked ? field.readOnlyHint : undefined,
              className: cn(isWide && "sm:col-span-2"),
            };

            return field.kind === "select" ? (
              <FormSelectField
                key={field.accessor}
                {...shared}
                emptyValue=""
                placeholder={t("choose")}
                clearable={!field.required}
                options={
                  field.options?.filter((option) => !option.hidden || option.value === initialValues[field.accessor]) ??
                  []
                }
              />
            ) : (
              <FormTextField
                key={field.accessor}
                {...shared}
                placeholder={field.placeholder}
                inputMode={field.kind === "number" ? "numeric" : undefined}
              />
            );
          })}
        </div>

        {flags.length > 0 && (
          <div className="flex flex-wrap gap-x-8 gap-y-1">
            {flags.map((field) => (
              <Controller
                key={field.accessor}
                control={control}
                name={field.accessor}
                render={({ field: { value, onChange } }) => (
                  <LabeledCheckbox
                    label={field.title}
                    disabled={isEdit && field.editable === false}
                    checked={value === "true"}
                    onChange={(checked) => onChange(String(checked))}
                  />
                )}
              />
            ))}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button type="submit" loading={formState.isSubmitting}>
            {t("save")}
          </Button>
        </DialogFooter>
      </form>
    </FormDialog>
  );
}
