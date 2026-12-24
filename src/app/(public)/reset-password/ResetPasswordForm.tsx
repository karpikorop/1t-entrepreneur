"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FormPasswordField } from "@/components/form/FormFields";
import { TextLink } from "@/components/TextLink";
import { Notice } from "@/components/Notice";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { translatedResolver } from "@/lib/form";
import { passwordField } from "@/lib/validation";

const resetPasswordSchema = z.object({ newPassword: passwordField });
type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

export function ResetPasswordForm() {
  const t = useTranslations("auth");
  const tv = useTranslations("validation");
  const tp = useTranslations("placeholder");
  const token = useSearchParams().get("token");
  const [status, setStatus] = useState<"idle" | "done" | "invalid">(token ? "idle" : "invalid");
  const { control, handleSubmit, formState } = useForm<ResetPasswordValues>({
    defaultValues: { newPassword: "" },
    resolver: translatedResolver(resetPasswordSchema, tv),
  });

  const submit = handleSubmit(async ({ newPassword }) => {
    if (!token) {
      return;
    }
    const { error } = await authClient.resetPassword({ newPassword, token });
    setStatus(error ? "invalid" : "done");
  });

  return (
    <div className="flex flex-col gap-4">
      {status === "done" && <Notice tone="green">{t("passwordChanged")}</Notice>}
      {status === "invalid" && <Notice tone="red">{t("invalidToken")}</Notice>}
      {status === "idle" && (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <FormPasswordField
            control={control}
            name="newPassword"
            label={t("newPassword")}
            placeholder={tp("newPassword")}
            autoComplete="new-password"
          />
          <Button type="submit" size="lg" loading={formState.isSubmitting} className="mt-1">
            {t("savePassword")}
          </Button>
        </form>
      )}
      <TextLink href="/login" className="self-start text-sm font-normal">
        {t("backToSignIn")}
      </TextLink>
    </div>
  );
}
