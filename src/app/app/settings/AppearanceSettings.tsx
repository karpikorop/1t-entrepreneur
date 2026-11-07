"use client";

import { Fieldset, Switch, useComputedColorScheme, useMantineColorScheme } from "@mantine/core";
import { useTranslations } from "next-intl";

export function AppearanceSettings() {
  const t = useTranslations("cabinet.settings");
  const { setColorScheme } = useMantineColorScheme();
  const computedColorScheme = useComputedColorScheme("light", { getInitialValueInEffect: true });

  return (
    <Fieldset legend={t("appearanceSection")}>
      <Switch
        label={t("darkTheme")}
        checked={computedColorScheme === "dark"}
        onChange={(event) => setColorScheme(event.currentTarget.checked ? "dark" : "light")}
      />
    </Fieldset>
  );
}
