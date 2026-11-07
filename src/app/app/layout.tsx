import { House, Settings } from "lucide-react";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { AppFrame } from "@/components/AppFrame";
import { PageLoader } from "@/components/PageLoader";
import { requireTenant } from "@/lib/session";
import { isSidebarCollapsed, SIDEBAR_COOKIE } from "@/lib/sidebar";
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
  const [t, organizationName, cookieStore] = await Promise.all([
    getTranslations("cabinet"),
    getOrganizationName(organizationId),
    cookies(),
  ]);

  return (
    <AppFrame
      title={organizationName ?? ""}
      userName={user.name}
      sections={[{ items: [{ href: "/app", label: t("nav.home"), icon: <House />, exact: true }] }]}
      footerItems={[{ href: "/app/settings", label: t("nav.settings"), icon: <Settings /> }]}
      defaultCollapsed={isSidebarCollapsed(cookieStore.get(SIDEBAR_COOKIE)?.value)}
      banner={session.impersonatedBy ? <ImpersonationBanner userName={user.name} /> : null}
    >
      {children}
    </AppFrame>
  );
}
