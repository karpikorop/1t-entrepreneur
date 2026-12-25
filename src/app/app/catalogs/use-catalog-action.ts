import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { CatalogActionResult } from "./actions";

/** Runs a change of a record and shows its outcome. The function returns `true` when the change is done. */
export function useCatalogAction() {
  const t = useTranslations("catalogs");

  return async (action: Promise<CatalogActionResult>, done: string): Promise<boolean> => {
    try {
      const { ok, error } = await action;
      if (ok) {
        toast.success(done);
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
