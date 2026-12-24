import { useTranslations } from "next-intl";
import { toast } from "sonner";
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
        toast.success(success);
      } else if (result.error === "locked") {
        toast.error(t("errors.locked"));
      } else if (result.error !== "emailTaken") {
        toast.error(ta("unknownError"));
      }
      return result;
    } catch {
      toast.error(ta("unknownError"));
      return null;
    }
  };
}
