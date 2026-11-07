"use client";

import { Alert, Anchor, Button, PasswordInput, Stack } from "@mantine/core";
import { useForm } from "@mantine/form";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { z } from "zod";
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
  const form = useForm<ResetPasswordValues>({
    initialValues: { newPassword: "" },
    validate: translatedResolver(resetPasswordSchema, tv),
  });

  const submit = form.onSubmit(async ({ newPassword }) => {
    if (!token) return;
    const { error } = await authClient.resetPassword({ newPassword, token });
    setStatus(error ? "invalid" : "done");
  });

  return (
    <Stack>
      {status === "done" && <Alert color="green">{t("passwordChanged")}</Alert>}
      {status === "invalid" && <Alert color="red">{t("invalidToken")}</Alert>}
      {status === "idle" && (
        <form onSubmit={submit}>
          <Stack>
            <PasswordInput
              label={t("newPassword")}
              placeholder={tp("newPassword")}
              autoComplete="new-password"
              {...form.getInputProps("newPassword")}
            />
            <Button type="submit" loading={form.submitting}>
              {t("savePassword")}
            </Button>
          </Stack>
        </form>
      )}
      <Anchor component={Link} href="/login" size="sm">
        {t("backToSignIn")}
      </Anchor>
    </Stack>
  );
}
