"use client";

import { Alert, Button, Stack } from "@mantine/core";
import { useTranslations } from "next-intl";
import { useOpenSettingsSection } from "../SettingsShell";

/** Shown in a section that needs the accounting settings before they exist. */
export function SetupAlert() {
  const t = useTranslations("cabinet.settings");
  const open = useOpenSettingsSection();

  return (
    <Alert color="yellow" title={t("setup.title")}>
      <Stack align="flex-start" gap="sm">
        {t("setup.text")}
        <Button variant="light" color="yellow" onClick={() => open("accounting")}>
          {t("setup.open")}
        </Button>
      </Stack>
    </Alert>
  );
}
