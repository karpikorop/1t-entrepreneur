import {
  ArrowLeftRight,
  Banknote,
  Boxes,
  ChartNoAxesColumn,
  Contact,
  Files,
  History,
  House,
  Package,
  Scale,
  Settings,
  ShoppingCart,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  Warehouse,
} from "lucide-react";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { AppFrame } from "@/components/AppFrame";
import { PageLoader } from "@/components/PageLoader";
import { TimeZoneProvider } from "@/components/TimeZoneProvider";
import { documentSections } from "@/lib/document-sections";
import { reportPaths } from "@/lib/report";
import { requireOrganization } from "@/lib/session";
import { SETTINGS_PATH, settingsPath } from "@/lib/settings-sections";
import { isSidebarCollapsed, SIDEBAR_COOKIE } from "@/lib/sidebar";
import { ImpersonationButton } from "./ImpersonationButton";
import { getOrganizationName, getOrganizationSettings } from "./queries";

export default function CabinetLayout({ children, modal }: LayoutProps<"/app">) {
  return (
    <Suspense fallback={<PageLoader />}>
      <CabinetFrame modal={modal}>{children}</CabinetFrame>
    </Suspense>
  );
}

async function CabinetFrame({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  const { user, session, organizationId } = await requireOrganization();
  const [t, td, tc, tr, organizationName, settings, cookieStore] = await Promise.all([
    getTranslations("cabinet"),
    getTranslations("documents.sections"),
    getTranslations("catalogs.nav"),
    getTranslations("reports.nav"),
    getOrganizationName(organizationId),
    getOrganizationSettings(organizationId),
    cookies(),
  ]);
  const { all, sales, purchases, cash, stock } = documentSections;

  return (
    <>
      <AppFrame
        title={organizationName ?? ""}
        userName={user.name}
        sections={[
          { items: [{ href: "/app", label: t("nav.home"), icon: <House />, exact: true }] },
          {
            label: t("nav.documents"),
            items: [
              { href: all.href, label: td("all"), icon: <Files />, exact: true },
              { href: sales.href, label: td("sales"), icon: <ShoppingCart />, exact: true },
              { href: purchases.href, label: td("purchases"), icon: <Truck />, exact: true },
              { href: cash.href, label: td("cash"), icon: <Wallet />, exact: true },
              { href: stock.href, label: td("stock"), icon: <ArrowLeftRight />, exact: true },
            ],
          },
          {
            label: t("nav.catalogs"),
            items: [
              { href: "/app/catalogs/products", label: tc("products"), icon: <Package /> },
              { href: "/app/catalogs/counterparties", label: tc("counterparties"), icon: <Users /> },
              { href: "/app/catalogs/other", label: tc("other"), icon: <Warehouse /> },
            ],
          },
          {
            label: t("nav.reports"),
            items: [
              { href: reportPaths.stock, label: tr("stock"), icon: <Boxes /> },
              { href: reportPaths.stockMovement, label: tr("stockMovement"), icon: <History /> },
              { href: reportPaths.sales, label: tr("sales"), icon: <TrendingUp /> },
              { href: reportPaths.debts, label: tr("debts"), icon: <Scale /> },
              { href: reportPaths.counterparty, label: tr("counterparty"), icon: <Contact /> },
              { href: reportPaths.cash, label: tr("cash"), icon: <Banknote /> },
            ],
          },
        ]}
        footerItems={[
          { href: settingsPath("profile"), activeBelow: SETTINGS_PATH, label: t("nav.settings"), icon: <Settings /> },
        ]}
        tabs={[
          { href: "/app", label: t("nav.home"), icon: <House />, exact: true },
          { href: all.href, label: t("nav.documents"), icon: <Files /> },
          { href: "/app/catalogs/products", activeBelow: "/app/catalogs", label: tc("products"), icon: <Package /> },
          {
            href: reportPaths.stock,
            activeBelow: "/app/reports",
            label: t("nav.reports"),
            icon: <ChartNoAxesColumn />,
          },
        ]}
        defaultCollapsed={isSidebarCollapsed(cookieStore.get(SIDEBAR_COOKIE)?.value)}
        headerActions={session.impersonatedBy ? <ImpersonationButton userName={user.name} /> : null}
      >
        <TimeZoneProvider timeZone={settings?.timeZone ?? null}>{children}</TimeZoneProvider>
      </AppFrame>
      {modal}
    </>
  );
}
