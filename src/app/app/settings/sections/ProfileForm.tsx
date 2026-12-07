"use client";

import { Button, Group, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { notifications } from "@mantine/notifications";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";
import { translatedResolver } from "@/lib/form";
import { profileSchema, type ProfileValues } from "../schemas";
import classes from "../Settings.module.css";

export function ProfileForm({ name }: { name: string }) {
  const t = useTranslations("cabinet.settings");
  const ta = useTranslations("auth");
  const tv = useTranslations("validation");
  const tp = useTranslations("placeholder");
  const router = useRouter();
  const form = useForm<ProfileValues>({
    initialValues: { name },
    validate: translatedResolver(profileSchema, tv),
  });

  const submit = form.onSubmit(async (values) => {
    const { error } = await authClient.updateUser({ name: values.name.trim() });
    if (error) {
      notifications.show({ color: "red", message: ta("unknownError") });
      return;
    }
    notifications.show({ color: "green", message: t("saved") });
    form.resetDirty();
    router.refresh();
  });

  return (
    <form onSubmit={submit}>
      <Group align="flex-end">
        <TextInput
          label={t("name")}
          placeholder={tp("personName")}
          className={classes.rowInput}
          {...form.getInputProps("name")}
        />
        <Button type="submit" loading={form.submitting} disabled={!form.isDirty()}>
          {t("save")}
        </Button>
      </Group>
    </form>
  );
}
