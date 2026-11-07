"use client";

import { Alert, Anchor, Button, Stack, Text, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { z } from "zod";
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
  const form = useForm<ForgotPasswordValues>({
    initialValues: { email: "" },
    validate: translatedResolver(forgotPasswordSchema, tv),
  });

  const submit = form.onSubmit(async ({ email }) => {
    await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setSent(true);
  });

  return (
    <form onSubmit={submit}>
      <Stack>
        {sent ? (
          <Alert color="green">{t("linkSent")}</Alert>
        ) : (
          <>
            <Text size="sm" c="dimmed">
              {t("forgotPasswordHint")}
            </Text>
            <TextInput
              label={t("email")}
              placeholder={tp("email")}
              type="email"
              autoComplete="email"
              {...form.getInputProps("email")}
            />
            <Button type="submit" loading={form.submitting}>
              {t("sendLink")}
            </Button>
          </>
        )}
        <Anchor component={Link} href="/login" size="sm">
          {t("backToSignIn")}
        </Anchor>
      </Stack>
    </form>
  );
}
