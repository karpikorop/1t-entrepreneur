import { withOrganization } from "@/db";
import { documentFormOptions, type FormOption } from "@/server/document-form";
import { getSettings } from "@/server/settings";
import type { SectionProps } from "../sections";
import { DefaultsForm } from "./DefaultsForm";
import { SetupAlert } from "./SetupAlert";

/** The choices of a select: records in use, and the chosen one even when it is hidden. */
function choices(options: FormOption[], chosenId: string | null) {
  return options
    .filter((option) => !option.hidden || option.id === chosenId)
    .map(({ id, name }) => ({ value: id, label: name }));
}

export async function DefaultsSection({ session }: SectionProps) {
  const { settings, options } = await withOrganization(session.organizationId, async (tx) => ({
    settings: await getSettings(tx),
    options: await documentFormOptions(tx),
  }));
  if (!settings) {
    return <SetupAlert />;
  }

  const customers = options.counterparties.filter((counterparty) => counterparty.isCustomer);

  return (
    <DefaultsForm
      values={{
        defaultCustomerId: settings.defaultCustomerId,
        defaultWarehouseId: settings.defaultWarehouseId,
        defaultCashAccountId: settings.defaultCashAccountId,
        defaultSalePriceCategoryId: settings.defaultSalePriceCategoryId,
        defaultReleasedById: settings.defaultReleasedById,
      }}
      options={{
        defaultCustomerId: choices(customers, settings.defaultCustomerId),
        defaultWarehouseId: choices(options.warehouses, settings.defaultWarehouseId),
        defaultCashAccountId: choices(options.cashAccounts, settings.defaultCashAccountId),
        defaultSalePriceCategoryId: choices(options.priceCategories, settings.defaultSalePriceCategoryId),
        defaultReleasedById: choices(options.employees, settings.defaultReleasedById),
      }}
    />
  );
}
