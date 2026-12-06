"use client";

import { Button, Group, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";
import { translatedResolver } from "@/lib/form";
import { settingsPath } from "@/lib/settings-sections";
import { emailField } from "@/lib/validation";
import classes from "../Settings.module.css";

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
  const form = useForm<ChangeEmailValues>({
    initialValues: { newEmail: currentEmail },
    validate: translatedResolver(changeEmailSchema, tv),
  });

  const submit = form.onSubmit(async ({ newEmail }) => {
    const { error } = await authClient.changeEmail({ newEmail, callbackURL: settingsPath("profile") });
    if (error) {
      notifications.show({ color: "red", message: ta("unknownError") });
      return;
    }
    notifications.show({ color: "green", message: t("emailRequested"), autoClose: false });
    form.reset();
  });

  return (
    <form onSubmit={submit}>
      <Group align="flex-end">
        <TextInput
          label={ta("email")}
          description={t("emailHint")}
          placeholder={tp("email")}
          type="email"
          className={classes.rowInput}
          {...form.getInputProps("newEmail")}
        />
        <Button type="submit" loading={form.submitting} disabled={!form.isDirty()}>
          {t("change")}
        </Button>
      </Group>
    </form>
  );
}
