"use client";

import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useOpenSettingsSection } from "../SettingsShell";

/** Shown in a section that needs the accounting settings before they exist. */
export function SetupAlert() {
  const t = useTranslations("cabinet.settings");
  const open = useOpenSettingsSection();

  return (
    <Alert tone="amber" title={t("setup.title")}>
      <p>{t("setup.text")}</p>
      <Button size="sm" className="mt-3" onClick={() => open("accounting")}>
        {t("setup.open")}
      </Button>
    </Alert>
  );
}
