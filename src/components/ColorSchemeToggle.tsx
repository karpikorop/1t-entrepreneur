"use client";

import {
  ActionIcon,
  type ActionIconProps,
  Tooltip,
  useComputedColorScheme,
  useMantineColorScheme,
} from "@mantine/core";
import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";

/** Both icons are rendered and hidden with CSS, so the server and client HTML match. */
export function ColorSchemeToggle(props: ActionIconProps) {
  const t = useTranslations("frame");
  const { setColorScheme } = useMantineColorScheme();
  const computedColorScheme = useComputedColorScheme("light", { getInitialValueInEffect: true });

  return (
    <Tooltip label={t("toggleTheme")}>
      <ActionIcon
        variant="subtle"
        color="gray"
        size="md"
        onClick={() => setColorScheme(computedColorScheme === "dark" ? "light" : "dark")}
        aria-label={t("toggleTheme")}
        {...props}
      >
        <Moon className="mantine-dark-hidden" />
        <Sun className="mantine-light-hidden" />
      </ActionIcon>
    </Tooltip>
  );
}
