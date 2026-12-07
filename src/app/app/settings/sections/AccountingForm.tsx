"use client";

import { Alert, Button, Group, Select, SimpleGrid, Stack, Switch, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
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
  const form = useForm<AccountingValues>({
    initialValues: values,
    validate: translatedResolver(accountingSchema, tv),
  });
  const timeZones = useMemo(
    () => [...new Set([values.timeZone, ...Intl.supportedValuesOf("timeZone")])],
    [values.timeZone],
  );

  const submit = form.onSubmit(async (changed) => {
    const result = await run(() => saveAccountingAction(changed));
    if (result?.ok) {
      form.resetDirty();
    }
  });

  return (
    <form onSubmit={submit}>
      <Stack>
        {isNew && <Alert color="yellow">{t("accounting.newHint")}</Alert>}
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <Select
            label={t("accounting.timeZone")}
            description={t("accounting.timeZoneHint")}
            data={timeZones}
            searchable
            allowDeselect={false}
            {...form.getInputProps("timeZone")}
          />
          <Select
            label={t("accounting.baseCurrency")}
            description={t("accounting.baseCurrencyHint")}
            data={currencies}
            allowDeselect={false}
            disabled={locked}
            {...form.getInputProps("baseCurrencyId")}
          />
          <TextInput
            label={t("accounting.costMethod")}
            description={t("accounting.costMethodHint")}
            value={t("accounting.fifo")}
            readOnly
            variant="filled"
          />
        </SimpleGrid>
        <Switch
          label={t("accounting.allowNegativeCash")}
          description={t("accounting.allowNegativeCashHint")}
          {...form.getInputProps("allowNegativeCashAccounts", { type: "checkbox" })}
        />
        <Group justify="flex-end">
          <Button type="submit" loading={form.submitting} disabled={!isNew && !form.isDirty()}>
            {t("save")}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
