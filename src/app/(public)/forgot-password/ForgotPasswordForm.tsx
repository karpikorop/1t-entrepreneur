"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FormTextField } from "@/components/form/FormFields";
import { TextLink } from "@/components/TextLink";
import { Notice } from "@/components/Notice";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { translatedResolver } from "@/lib/form";
import { emailField } from "@/lib/validation";

const forgotPasswordSchema = z.object({ email: emailField });
type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const tv = useTranslations("validation");
  const tp = useTranslations("placeholder");
  const [sent, setSent] = useState(false);
  const { control, handleSubmit, formState } = useForm<ForgotPasswordValues>({
    defaultValues: { email: "" },
    resolver: translatedResolver(forgotPasswordSchema, tv),
  });

  const submit = handleSubmit(async ({ email }) => {
    await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setSent(true);
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      {sent ? (
        <Notice tone="green">{t("linkSent")}</Notice>
      ) : (
        <>
          <p className="text-sm text-pretty text-muted-foreground">{t("forgotPasswordHint")}</p>
          <FormTextField
            control={control}
            name="email"
            label={t("email")}
            placeholder={tp("email")}
            type="email"
            autoComplete="email"
          />
          <Button type="submit" size="lg" loading={formState.isSubmitting} className="mt-1">
            {t("sendLink")}
          </Button>
        </>
      )}
      <TextLink href="/login" className="self-start text-sm font-normal">
        {t("backToSignIn")}
      </TextLink>
    </form>
  );
}
