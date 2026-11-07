import { getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { AppFrame } from "@/components/AppFrame";
import { PageLoader } from "@/components/PageLoader";
import { requireTenant } from "@/lib/session";
import { ImpersonationBanner } from "./ImpersonationBanner";
import { getOrganizationName } from "./queries";

export default function CabinetLayout({ children }: LayoutProps<"/app">) {
  return (
    <Suspense fallback={<PageLoader />}>
      <CabinetFrame>{children}</CabinetFrame>
    </Suspense>
  );
}

async function CabinetFrame({ children }: { children: ReactNode }) {
  const { user, session, organizationId } = await requireTenant();
  const [t, organizationName] = await Promise.all([getTranslations("cabinet"), getOrganizationName(organizationId)]);

  return (
    <AppFrame
      title={organizationName ?? ""}
      userName={user.name}
      navItems={[
        { href: "/app", label: t("nav.home") },
        { href: "/app/settings", label: t("nav.settings") },
      ]}
      banner={session.impersonatedBy ? <ImpersonationBanner userName={user.name} /> : null}
    >
      {children}
    </AppFrame>
  );
}
