import { notifications } from "@mantine/notifications";
import { useTranslations } from "next-intl";
import type { SettingsResult } from "./actions";

/**
 * Runs a settings action and shows its result as a notification.
 * A taken email gets no notification, because the form shows it at the field.
 */
export function useSettingsAction() {
  const t = useTranslations("cabinet.settings");
  const ta = useTranslations("auth");

  return async (
    action: () => Promise<SettingsResult>,
    success: string = t("saved"),
  ): Promise<SettingsResult | null> => {
    try {
      const result = await action();
      if (result.ok) {
        notifications.show({ color: "green", message: success });
      } else if (result.error === "locked") {
        notifications.show({ color: "red", message: t("errors.locked") });
      } else if (result.error !== "emailTaken") {
        notifications.show({ color: "red", message: ta("unknownError") });
      }
      return result;
    } catch {
      notifications.show({ color: "red", message: ta("unknownError") });
      return null;
    }
  };
}
