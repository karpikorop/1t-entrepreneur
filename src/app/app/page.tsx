import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DocumentTypeIcon } from "@/components/DocumentTypeIcon";
import { LinkButton } from "@/components/LinkButton";
import { PageHeader } from "@/components/PageHeader";
import { Notice } from "@/components/Notice";
import type { FormDocumentType } from "@/lib/document-form";
import { newDocumentHref } from "@/lib/document-sections";
import { reportKeys, reportPaths } from "@/lib/report";
import { isOrganizationOwner, requireOrganization } from "@/lib/session";
import { settingsPath } from "@/lib/settings-sections";
import { getOrganizationSettings } from "./queries";

/** The documents of an ordinary working day. */
const frequentTypes: FormDocumentType[] = [
  "sale",
  "purchase",
  "customer_payment",
  "supplier_payment",
  "transfer",
  "write_off",
];

export default async function CabinetHomePage() {
  const { user, organizationId } = await requireOrganization();
  const [t, tn, td, tr, settings, isOwner] = await Promise.all([
    getTranslations("cabinet.home"),
    getTranslations("cabinet.nav"),
    getTranslations("documents"),
    getTranslations("reports.nav"),
    getOrganizationSettings(organizationId),
    isOrganizationOwner(user.id, organizationId),
  ]);

  if (!settings) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader title={t("title")} />
        <Notice tone="amber" title={t("setupTitle")} className="max-w-2xl">
          <p>{isOwner ? t("setupText") : `${t("setupText")} ${t("setupOwnerText")}`}</p>
          {isOwner && (
            <LinkButton href={settingsPath("accounting")} size="sm" className="mt-3">
              {t("setupOpen")}
            </LinkButton>
          )}
        </Notice>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8">
      <PageHeader title={t("title")} />

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-muted-foreground">{t("create")}</h2>
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-3">
          {frequentTypes.map((type) => (
            <Link
              key={type}
              href={newDocumentHref(type, { back: null })}
              className="group flex flex-col items-start gap-3.5 rounded-2xl border p-4 transition-[border-color,box-shadow] outline-none hover:border-input hover:shadow-(--shadow-panel) focus-visible:ring-[3px] focus-visible:ring-ring/40"
            >
              <DocumentTypeIcon type={type} size="lg" />
              <span className="min-w-0">
                <span className="block leading-snug font-semibold tracking-tight">{td(`types.${type}`)}</span>
                <span className="mt-0.5 block text-[0.8125rem] text-pretty text-muted-foreground max-sm:hidden">
                  {td(`help.${type}`)}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-muted-foreground">{tn("reports")}</h2>
        <div className="grid overflow-hidden rounded-2xl border sm:grid-cols-2 lg:grid-cols-3">
          {reportKeys.map((key) => (
            <Link
              key={key}
              href={reportPaths[key]}
              className="group -mr-px -mb-px flex h-13 items-center justify-between gap-3 border-r border-b px-4 font-medium transition-colors outline-none hover:bg-accent focus-visible:bg-accent"
            >
              {tr(key)}
              <ChevronRight className="size-4 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
