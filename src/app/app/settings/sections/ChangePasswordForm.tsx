"use client";

import { Button, Group, PasswordInput, SimpleGrid, Stack, Title } from "@mantine/core";
import { useForm } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { useTranslations } from "next-intl";
import { z } from "zod";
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
  const form = useForm<ChangePasswordValues>({
    initialValues: { currentPassword: "", newPassword: "" },
    validate: translatedResolver(changePasswordSchema, tv),
  });

  const submit = form.onSubmit(async (values) => {
    const { error } = await authClient.changePassword({ ...values, revokeOtherSessions: true });
    if (error) {
      if (error.code === "INVALID_PASSWORD") {
        form.setFieldError("currentPassword", t("wrongPassword"));
      } else {
        notifications.show({ color: "red", message: ta("unknownError") });
      }
      return;
    }
    notifications.show({ color: "green", message: t("passwordSaved") });
    form.reset();
  });

  return (
    <form onSubmit={submit}>
      <Stack>
        <Title order={4}>{t("passwordSection")}</Title>
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <PasswordInput
            label={t("currentPassword")}
            placeholder={tp("currentPassword")}
            autoComplete="current-password"
            {...form.getInputProps("currentPassword")}
          />
          <PasswordInput
            label={t("newPassword")}
            placeholder={tp("newPassword")}
            autoComplete="new-password"
            {...form.getInputProps("newPassword")}
          />
        </SimpleGrid>
        <Group justify="flex-end">
          <Button type="submit" loading={form.submitting}>
            {t("changePassword")}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
