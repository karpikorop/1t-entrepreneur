"use client";

import { Button, Group, Select, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { useForm } from "@mantine/form";
import { useTranslations } from "next-intl";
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
  const form = useForm<DefaultsValues>({ initialValues: values });

  const submit = form.onSubmit(async (changed) => {
    const result = await run(() => saveDefaultsAction(changed));
    if (result?.ok) {
      form.resetDirty();
    }
  });

  return (
    <form onSubmit={submit}>
      <Stack>
        <div>
          <Title order={4}>{t("defaults.title")}</Title>
          <Text size="sm" c="dimmed">
            {t("defaults.hint")}
          </Text>
        </div>
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          {fields.map((field) => (
            <Select
              key={field}
              label={t(`defaults.${field}`)}
              placeholder={t("defaults.notChosen")}
              data={options[field]}
              searchable
              clearable
              {...form.getInputProps(field)}
            />
          ))}
        </SimpleGrid>
        <Group justify="flex-end">
          <Button type="submit" loading={form.submitting} disabled={!form.isDirty()}>
            {t("save")}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
