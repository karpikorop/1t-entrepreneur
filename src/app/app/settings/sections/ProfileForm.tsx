"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormTextField } from "@/components/form/FormFields";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { translatedResolver } from "@/lib/form";
import { profileSchema, type ProfileValues } from "../schemas";

export function ProfileForm({ name }: { name: string }) {
  const t = useTranslations("cabinet.settings");
  const ta = useTranslations("auth");
  const tv = useTranslations("validation");
  const tp = useTranslations("placeholder");
  const router = useRouter();
  const { control, handleSubmit, reset, formState } = useForm<ProfileValues>({
    defaultValues: { name },
    resolver: translatedResolver(profileSchema, tv),
  });

  const submit = handleSubmit(async (values) => {
    const { error } = await authClient.updateUser({ name: values.name.trim() });
    if (error) {
      toast.error(ta("unknownError"));
      return;
    }
    toast.success(t("saved"));
    reset(values);
    router.refresh();
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
      <FormTextField control={control} name="name" label={t("name")} placeholder={tp("personName")} />
      <Button type="submit" loading={formState.isSubmitting} disabled={!formState.isDirty} className="sm:self-end">
        {t("save")}
      </Button>
    </form>
  );
}
