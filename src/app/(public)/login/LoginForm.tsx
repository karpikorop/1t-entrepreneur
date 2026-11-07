"use client";

import { Alert, Anchor, Button, PasswordInput, Stack, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { z } from "zod";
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
  const form = useForm<LoginValues>({
    initialValues: { email: "", password: "" },
    validate: translatedResolver(loginSchema, tv),
  });

  const submit = form.onSubmit(async (values) => {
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
    <form onSubmit={submit}>
      <Stack>
        {error && <Alert color="red">{error}</Alert>}
        <TextInput
          label={t("email")}
          placeholder={tp("email")}
          type="email"
          autoComplete="email"
          {...form.getInputProps("email")}
        />
        <PasswordInput
          label={t("password")}
          placeholder={tp("password")}
          autoComplete="current-password"
          {...form.getInputProps("password")}
        />
        <Button type="submit" loading={form.submitting}>
          {t("signIn")}
        </Button>
        <Anchor component={Link} href="/forgot-password" size="sm">
          {t("forgotPassword")}
        </Anchor>
      </Stack>
    </form>
  );
}
