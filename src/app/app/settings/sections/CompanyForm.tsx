"use client";

import { Button, Group, SimpleGrid, Stack, Text, Textarea, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { useTranslations } from "next-intl";
import { translatedResolver } from "@/lib/form";
import { saveCompanyAction } from "../actions";
import { companySchema, type CompanyValues } from "../schemas";
import { useSettingsAction } from "../useSettingsAction";

export function CompanyForm({ values }: { values: CompanyValues }) {
  const t = useTranslations("cabinet.settings");
  const tv = useTranslations("validation");
  const tp = useTranslations("placeholder");
  const run = useSettingsAction();
  const form = useForm<CompanyValues>({
    initialValues: values,
    validate: translatedResolver(companySchema, tv),
  });

  const submit = form.onSubmit(async (changed) => {
    const result = await run(() => saveCompanyAction(changed));
    if (result?.ok) {
      form.resetDirty();
    }
  });

  return (
    <form onSubmit={submit}>
      <Stack>
        <Text size="sm" c="dimmed">
          {t("company.hint")}
        </Text>
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <TextInput
            label={t("company.organizationName")}
            description={t("company.organizationNameHint")}
            placeholder={tp("organizationName")}
            {...form.getInputProps("organizationName")}
          />
          <TextInput
            label={t("company.legalName")}
            description={t("company.legalNameHint")}
            placeholder={tp("legalName")}
            {...form.getInputProps("legalName")}
          />
          <TextInput label={t("company.edrpou")} {...form.getInputProps("edrpou")} />
          <TextInput label={t("company.ipn")} {...form.getInputProps("ipn")} />
          <TextInput label={t("company.address")} placeholder={tp("address")} {...form.getInputProps("address")} />
          <TextInput label={t("company.phone")} placeholder={tp("phone")} {...form.getInputProps("phone")} />
        </SimpleGrid>
        <Textarea
          label={t("company.bankDetails")}
          description={t("company.bankDetailsHint")}
          placeholder={tp("bankDetails")}
          autosize
          minRows={2}
          {...form.getInputProps("bankDetails")}
        />
        <Group justify="flex-end">
          <Button type="submit" loading={form.submitting} disabled={!form.isDirty()}>
            {t("save")}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
