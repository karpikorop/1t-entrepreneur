"use client";

import { Button, Group, Modal, PasswordInput, Stack, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { useTranslations } from "next-intl";
import { translatedResolver } from "@/lib/form";
import { addMemberAction } from "../actions";
import { memberSchema, type MemberValues } from "../schemas";
import { useSettingsAction } from "../useSettingsAction";

interface AddMemberModalProps {
  opened: boolean;
  onClose: () => void;
}

export function AddMemberModal({ opened, onClose }: AddMemberModalProps) {
  const t = useTranslations("cabinet.settings");
  const ta = useTranslations("auth");
  const tv = useTranslations("validation");
  const tp = useTranslations("placeholder");
  const run = useSettingsAction();
  const form = useForm<MemberValues>({
    initialValues: { name: "", email: "", password: "" },
    validate: translatedResolver(memberSchema, tv),
  });

  const close = () => {
    form.reset();
    onClose();
  };

  const submit = form.onSubmit(async (values) => {
    const result = await run(() => addMemberAction(values), t("users.added"));
    if (result?.ok) {
      close();
    } else if (result?.error === "emailTaken") {
      form.setFieldError("email", t("users.emailTaken"));
    }
  });

  return (
    <Modal opened={opened} onClose={close} title={t("users.add")}>
      <form onSubmit={submit}>
        <Stack>
          <TextInput label={t("name")} placeholder={tp("personName")} {...form.getInputProps("name")} />
          <TextInput label={ta("email")} placeholder={tp("email")} type="email" {...form.getInputProps("email")} />
          <PasswordInput
            label={t("users.password")}
            description={t("users.passwordHint")}
            placeholder={tp("newPassword")}
            autoComplete="new-password"
            {...form.getInputProps("password")}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={close}>
              {t("cancel")}
            </Button>
            <Button type="submit" loading={form.submitting}>
              {t("users.add")}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
