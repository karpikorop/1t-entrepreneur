"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FormPasswordField, FormTextField } from "@/components/form/FormFields";
import { TextLink } from "@/components/TextLink";
import { Notice } from "@/components/Notice";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { translatedResolver } from "@/lib/form";
import { homePathFor } from "@/lib/routes";
import { emailField, requiredText } from "@/lib/validation";

const loginSchema = z.object({ email: emailField, password: requiredText });
type LoginValues = z.infer<typeof loginSchema>;

export function LoginForm() {
  const t = useTranslations("auth");
  const tv = useTranslations("validation");
  const tp = useTranslations("placeholder");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<LoginValues>({
    defaultValues: { email: "", password: "" },
    resolver: translatedResolver(loginSchema, tv),
  });

  const submit = handleSubmit(async (values) => {
    setError(null);
    const { data, error: signInError } = await authClient.signIn.email(values);
    if (signInError) {
      setError(signInError.code === "BANNED_USER" ? t("accountInactive") : t("invalidCredentials"));
      return;
    }
    router.push(homePathFor(data.user.role));
    router.refresh();
  });

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      {error && <Notice tone="red">{error}</Notice>}
      <FormTextField
        control={control}
        name="email"
        label={t("email")}
        placeholder={tp("email")}
        type="email"
        autoComplete="email"
      />
      <FormPasswordField
        control={control}
        name="password"
        label={t("password")}
        placeholder={tp("password")}
        autoComplete="current-password"
      />
      <Button type="submit" size="lg" loading={formState.isSubmitting} className="mt-1">
        {t("signIn")}
      </Button>
      <TextLink href="/forgot-password" className="self-start text-sm font-normal">
        {t("forgotPassword")}
      </TextLink>
    </form>
  );
}
