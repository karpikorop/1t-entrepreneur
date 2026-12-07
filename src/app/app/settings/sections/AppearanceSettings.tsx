"use client";

import { Input, type MantineColorScheme, SegmentedControl, useMantineColorScheme } from "@mantine/core";
import { useMounted } from "@mantine/hooks";
import { useTranslations } from "next-intl";

const schemes: MantineColorScheme[] = ["light", "dark", "auto"];

export function AppearanceSettings() {
  const t = useTranslations("cabinet.settings");
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  /** The server does not know the saved theme, so the control waits for the browser. */
  const mounted = useMounted();

  return (
    <Input.Wrapper label={t("theme.label")} description={t("theme.hint")}>
      <div>
        {mounted && (
          <SegmentedControl
            mt="xs"
            value={colorScheme}
            onChange={(value) => setColorScheme(schemes.find((scheme) => scheme === value) ?? "auto")}
            data={schemes.map((scheme) => ({ value: scheme, label: t(`theme.${scheme}`) }))}
          />
        )}
      </div>
    </Input.Wrapper>
  );
}
