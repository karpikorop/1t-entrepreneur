"use client";

import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FormPasswordField } from "@/components/form/FormFields";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { translatedResolver } from "@/lib/form";
import { passwordField, requiredText } from "@/lib/validation";

const changePasswordSchema = z.object({ currentPassword: requiredText, newPassword: passwordField });
type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export function ChangePasswordForm() {
  const t = useTranslations("cabinet.settings");
  const ta = useTranslations("auth");
  const tv = useTranslations("validation");
  const tp = useTranslations("placeholder");
  const { control, handleSubmit, reset, setError, formState } = useForm<ChangePasswordValues>({
    defaultValues: { currentPassword: "", newPassword: "" },
    resolver: translatedResolver(changePasswordSchema, tv),
  });

  const submit = handleSubmit(async (values) => {
    const { error } = await authClient.changePassword({ ...values, revokeOtherSessions: true });
    if (error) {
      if (error.code === "INVALID_PASSWORD") {
        setError("currentPassword", { message: t("wrongPassword") });
      } else {
        toast.error(ta("unknownError"));
      }
      return;
    }
    toast.success(t("passwordSaved"));
    reset();
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <h3 className="text-base font-semibold tracking-tight">{t("passwordSection")}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormPasswordField
          control={control}
          name="currentPassword"
          label={t("currentPassword")}
          placeholder={tp("currentPassword")}
          autoComplete="current-password"
        />
        <FormPasswordField
          control={control}
          name="newPassword"
          label={t("newPassword")}
          placeholder={tp("newPassword")}
          autoComplete="new-password"
        />
      </div>
      <Button type="submit" loading={formState.isSubmitting} className="sm:self-end">
        {t("changePassword")}
      </Button>
    </form>
  );
}
