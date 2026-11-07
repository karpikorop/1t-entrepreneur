"use client";

import { Button, Divider, Group, Modal, PasswordInput, Stack, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { useDisclosure } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import { useTranslations } from "next-intl";
import { translatedResolver } from "@/lib/form";
import { createOrganizationAction } from "../actions";
import { type CreateOrganizationInput, createOrganizationSchema } from "../schemas";

export function CreateOrganizationButton() {
  const t = useTranslations("admin");
  const ta = useTranslations("auth");
  const tv = useTranslations("validation");
  const tp = useTranslations("placeholder");
  const [opened, { open, close }] = useDisclosure();
  const form = useForm<CreateOrganizationInput>({
    initialValues: { organizationName: "", ownerName: "", email: "", password: "" },
    validate: translatedResolver(createOrganizationSchema, tv),
  });

  const closeModal = () => {
    close();
    form.reset();
  };

  const submit = form.onSubmit(async (values) => {
    try {
      const result = await createOrganizationAction(values);
      if (!result.ok) {
        if (result.error === "emailTaken") form.setFieldError("email", t("organizations.emailTaken"));
        return;
      }
      notifications.show({ color: "green", message: t("organizations.created") });
      closeModal();
    } catch {
      notifications.show({ color: "red", message: ta("unknownError") });
    }
  });

  return (
    <>
      <Button onClick={open}>{t("organizations.create")}</Button>
      <Modal opened={opened} onClose={closeModal} title={t("organizations.create")}>
        <form onSubmit={submit}>
          <Stack>
            <TextInput
              label={t("organizations.name")}
              placeholder={tp("organizationName")}
              {...form.getInputProps("organizationName")}
            />
            <Divider label={t("organizations.ownerSection")} labelPosition="left" />
            <TextInput
              label={t("organizations.ownerName")}
              placeholder={tp("personName")}
              {...form.getInputProps("ownerName")}
            />
            <TextInput label={ta("email")} placeholder={tp("email")} type="email" {...form.getInputProps("email")} />
            <PasswordInput
              label={ta("password")}
              placeholder={tp("newPassword")}
              autoComplete="new-password"
              {...form.getInputProps("password")}
            />
            <Group justify="flex-end">
              <Button variant="default" onClick={closeModal}>
                {t("cancel")}
              </Button>
              <Button type="submit" loading={form.submitting}>
                {t("save")}
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
    </>
  );
}
