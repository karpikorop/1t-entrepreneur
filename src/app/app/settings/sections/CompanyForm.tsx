"use client";

import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { FormTextareaField, FormTextField } from "@/components/form/FormFields";
import { Button } from "@/components/ui/button";
import { translatedResolver } from "@/lib/form";
import { saveCompanyAction } from "../actions";
import { companySchema, type CompanyValues } from "../schemas";
import { useSettingsAction } from "../useSettingsAction";

export function CompanyForm({ values }: { values: CompanyValues }) {
  const t = useTranslations("cabinet.settings");
  const tv = useTranslations("validation");
  const tp = useTranslations("placeholder");
  const run = useSettingsAction();
  const { control, handleSubmit, reset, formState } = useForm<CompanyValues>({
    defaultValues: values,
    resolver: translatedResolver(companySchema, tv),
  });

  const submit = handleSubmit(async (changed) => {
    const result = await run(() => saveCompanyAction(changed));
    if (result?.ok) {
      reset(changed);
    }
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <p className="text-sm text-pretty text-muted-foreground">{t("company.hint")}</p>
      <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
        <FormTextField
          control={control}
          name="organizationName"
          label={t("company.organizationName")}
          description={t("company.organizationNameHint")}
          placeholder={tp("organizationName")}
        />
        <FormTextField
          control={control}
          name="legalName"
          label={t("company.legalName")}
          description={t("company.legalNameHint")}
          placeholder={tp("legalName")}
        />
        <FormTextField control={control} name="edrpou" label={t("company.edrpou")} />
        <FormTextField control={control} name="ipn" label={t("company.ipn")} />
        <FormTextField control={control} name="address" label={t("company.address")} placeholder={tp("address")} />
        <FormTextField control={control} name="phone" label={t("company.phone")} placeholder={tp("phone")} />
      </div>
      <FormTextareaField
        control={control}
        name="bankDetails"
        label={t("company.bankDetails")}
        description={t("company.bankDetailsHint")}
        placeholder={tp("bankDetails")}
        rows={2}
      />
      <Button type="submit" loading={formState.isSubmitting} disabled={!formState.isDirty} className="sm:self-end">
        {t("save")}
      </Button>
    </form>
  );
}
