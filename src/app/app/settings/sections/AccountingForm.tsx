"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { FormSelectField, FormSwitchField } from "@/components/form/FormFields";
import { TextField } from "@/components/form/TextField";
import { Notice } from "@/components/Notice";
import { Button } from "@/components/ui/button";
import { translatedResolver } from "@/lib/form";
import { saveAccountingAction } from "../actions";
import { accountingSchema, type AccountingValues } from "../schemas";
import { useSettingsAction } from "../useSettingsAction";

interface AccountingFormProps {
  values: AccountingValues;
  currencies: { value: string; label: string }[];
  /** The organization has posted documents, so the base currency cannot change. */
  locked: boolean;
  /** The organization has no settings yet. */
  isNew: boolean;
}

export function AccountingForm({ values, currencies, locked, isNew }: AccountingFormProps) {
  const t = useTranslations("cabinet.settings");
  const tv = useTranslations("validation");
  const run = useSettingsAction();
  const { control, handleSubmit, reset, formState } = useForm<AccountingValues>({
    defaultValues: values,
    resolver: translatedResolver(accountingSchema, tv),
  });
  const timeZones = useMemo(
    () =>
      [...new Set([values.timeZone, ...Intl.supportedValuesOf("timeZone")])].map((zone) => ({
        value: zone,
        label: zone,
      })),
    [values.timeZone],
  );

  const submit = handleSubmit(async (changed) => {
    const result = await run(() => saveAccountingAction(changed));
    if (result?.ok) {
      reset(changed);
    }
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      {isNew && <Notice tone="amber">{t("accounting.newHint")}</Notice>}
      <div className="grid gap-5 sm:grid-cols-2">
        <FormSelectField
          control={control}
          name="timeZone"
          label={t("accounting.timeZone")}
          description={t("accounting.timeZoneHint")}
          options={timeZones}
          searchable
        />
        <FormSelectField
          control={control}
          name="baseCurrencyId"
          emptyValue=""
          label={t("accounting.baseCurrency")}
          description={t("accounting.baseCurrencyHint")}
          options={currencies}
          disabled={locked}
        />
        <TextField
          label={t("accounting.costMethod")}
          description={t("accounting.costMethodHint")}
          value={t("accounting.fifo")}
          onChange={() => undefined}
          readOnly
        />
      </div>
      <FormSwitchField
        control={control}
        name="allowNegativeCashAccounts"
        label={t("accounting.allowNegativeCash")}
        description={t("accounting.allowNegativeCashHint")}
      />
      <Button
        type="submit"
        loading={formState.isSubmitting}
        disabled={!isNew && !formState.isDirty}
        className="sm:self-end"
      >
        {t("save")}
      </Button>
    </form>
  );
}
