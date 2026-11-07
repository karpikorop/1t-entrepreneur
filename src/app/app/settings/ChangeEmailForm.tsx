"use client";

import { Button, Fieldset, Stack, Text, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";
import { translatedResolver } from "@/lib/form";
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
  const form = useForm<ChangeEmailValues>({
    initialValues: { newEmail: "" },
    validate: translatedResolver(changeEmailSchema, tv),
  });

  const submit = form.onSubmit(async ({ newEmail }) => {
    const { error } = await authClient.changeEmail({ newEmail, callbackURL: "/app/settings" });
    if (error) {
      notifications.show({ color: "red", message: ta("unknownError") });
      return;
    }
    notifications.show({ color: "green", message: t("emailRequested"), autoClose: false });
    form.reset();
  });

  return (
    <Fieldset legend={t("emailSection")}>
      <form onSubmit={submit}>
        <Stack>
          <Text size="sm" c="dimmed">
            {t("currentEmail", { email: currentEmail })}
          </Text>
          <TextInput label={t("newEmail")} placeholder={tp("email")} type="email" {...form.getInputProps("newEmail")} />
          <Button type="submit" loading={form.submitting} w="fit-content">
            {t("save")}
          </Button>
        </Stack>
      </form>
    </Fieldset>
  );
}
