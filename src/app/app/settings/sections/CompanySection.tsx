import { getOrganizationName, getOrganizationSettings } from "../../queries";
import type { SectionProps } from "../sections";
import { CompanyForm } from "./CompanyForm";
import { SetupAlert } from "./SetupAlert";

export async function CompanySection({ session }: SectionProps) {
  const [settings, organizationName] = await Promise.all([
    getOrganizationSettings(session.organizationId),
    getOrganizationName(session.organizationId),
  ]);
  if (!settings) {
    return <SetupAlert />;
  }

  return (
    <CompanyForm
      values={{
        organizationName: organizationName ?? "",
        legalName: settings.legalName ?? "",
        edrpou: settings.edrpou ?? "",
        ipn: settings.ipn ?? "",
        address: settings.address ?? "",
        phone: settings.phone ?? "",
        bankDetails: settings.bankDetails ?? "",
      }}
    />
  );
}
