import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { LinkButton } from "@/components/LinkButton";
import { Logo } from "@/components/Logo";
import { StackedBoxes } from "@/components/StackedBoxes";

export default async function HomePage() {
  const t = await getTranslations();

  return (
    <div className="flex min-h-dvh flex-col bg-card">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-5">
        <Logo height={22} />
        <LinkButton href="/login" variant="outline" className="max-sm:hidden">
          {t("public.signIn")}
        </LinkButton>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-8 px-6 pb-16 lg:grid-cols-[1.1fr_1fr]">
        <div className="flex flex-col items-start gap-6 max-lg:order-2">
          <h1 className="text-4xl leading-[1.08] font-semibold tracking-[-0.03em] text-balance sm:text-5xl lg:text-6xl">
            {t("app.description")}
          </h1>
          <p className="max-w-lg text-lg text-pretty text-muted-foreground">{t("public.subtitle")}</p>
          <LinkButton href="/login" size="lg" className="mt-2">
            {t("public.signIn")}
            <ArrowRight />
          </LinkButton>
        </div>
        <StackedBoxes className="mx-auto max-w-72 text-foreground/25 max-lg:order-1 sm:max-w-sm lg:max-w-none [--box:var(--card)]" />
      </main>
    </div>
  );
}
