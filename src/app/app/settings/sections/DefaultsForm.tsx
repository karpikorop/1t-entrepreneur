"use client";

import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { FormSelectField } from "@/components/form/FormFields";
import { Button } from "@/components/ui/button";
import { saveDefaultsAction } from "../actions";
import type { DefaultsValues } from "../schemas";
import { useSettingsAction } from "../useSettingsAction";

const fields = [
  "defaultCustomerId",
  "defaultWarehouseId",
  "defaultCashAccountId",
  "defaultSalePriceCategoryId",
  "defaultReleasedById",
] as const satisfies readonly (keyof DefaultsValues)[];

interface DefaultsFormProps {
  values: DefaultsValues;
  options: Record<keyof DefaultsValues, { value: string; label: string }[]>;
}

export function DefaultsForm({ values, options }: DefaultsFormProps) {
  const t = useTranslations("cabinet.settings");
  const run = useSettingsAction();
  const { control, handleSubmit, reset, formState } = useForm<DefaultsValues>({ defaultValues: values });

  const submit = handleSubmit(async (changed) => {
    const result = await run(() => saveDefaultsAction(changed));
    if (result?.ok) {
      reset(changed);
    }
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div>
        <h3 className="text-base font-semibold tracking-tight">{t("defaults.title")}</h3>
        <p className="mt-0.5 text-sm text-pretty text-muted-foreground">{t("defaults.hint")}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => (
          <FormSelectField
            key={field}
            control={control}
            name={field}
            label={t(`defaults.${field}`)}
            placeholder={t("defaults.notChosen")}
            options={options[field]}
            searchable
            clearable
            limit={100}
          />
        ))}
      </div>
      <Button type="submit" loading={formState.isSubmitting} disabled={!formState.isDirty} className="sm:self-end">
        {t("save")}
      </Button>
    </form>
  );
}
