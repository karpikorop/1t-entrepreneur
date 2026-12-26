"use client";

import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FormTextField } from "@/components/form/FormFields";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { translatedResolver } from "@/lib/form";
import { settingsPath } from "@/lib/settings-sections";
import { emailField } from "@/lib/validation";

const changeEmailSchema = z.object({ newEmail: emailField });
type ChangeEmailValues = z.infer<typeof changeEmailSchema>;

interface ChangeEmailFormProps {
  currentEmail: string;
}

export function ChangeEmailForm({ currentEmail }: ChangeEmailFormProps) {
  const t = useTranslations("cabinet.settings");
  const ta = useTranslations("auth");
  const tv = useTranslations("validation");
  const tp = useTranslations("placeholder");
  const { control, handleSubmit, reset, formState } = useForm<ChangeEmailValues>({
    defaultValues: { newEmail: currentEmail },
    resolver: translatedResolver(changeEmailSchema, tv),
  });

  const submit = handleSubmit(async ({ newEmail }) => {
    const { error } = await authClient.changeEmail({ newEmail, callbackURL: settingsPath("profile") });
    if (error) {
      toast.error(ta("unknownError"));
      return;
    }
    toast.success(t("emailRequested"), { duration: Infinity, closeButton: true });
    reset();
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
      <FormTextField
        control={control}
        name="newEmail"
        label={ta("email")}
        description={t("emailHint")}
        placeholder={tp("email")}
        type="email"
      />
      <Button
        type="submit"
        variant="outline"
        loading={formState.isSubmitting}
        disabled={!formState.isDirty}
        className="sm:self-end"
      >
        {t("change")}
      </Button>
    </form>
  );
}
