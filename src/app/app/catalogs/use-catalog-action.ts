import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { CatalogActionResult } from "./actions";

/** Runs a change of a record, shows its outcome and loads the list again. Returns `true` when the change is done. */
export function useCatalogAction(reload: () => Promise<void>) {
  const t = useTranslations("catalogs");

  return async (action: Promise<CatalogActionResult>, done: string): Promise<boolean> => {
    try {
      const { ok, error } = await action;
      if (ok) {
        toast.success(done);
        void reload();
      } else {
        toast.error(error ? t(`errors.${error}`) : t("saveFailed"));
      }
      return ok;
    } catch {
      toast.error(t("saveFailed"));
      return false;
    }
  };
}
