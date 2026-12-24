import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { StackedBoxes } from "./StackedBoxes";

interface AuthCardProps {
  title: string;
  children: ReactNode;
}

export function AuthCard({ title, children }: AuthCardProps) {
  const t = useTranslations();

  return (
    <main className="grid min-h-dvh bg-card lg:grid-cols-2">
      <div className="flex flex-col p-6 md:p-10">
        <Link
          href="/"
          className="inline-flex w-fit items-center gap-1.5 rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <ArrowLeft className="size-4" />
          {t("auth.backToHome")}
        </Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-7 py-10">
          <Logo markOnly height={40} />
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          {children}
        </div>
      </div>

      <aside className="relative m-3 hidden flex-col justify-between overflow-hidden rounded-3xl bg-[oklch(0.205_0.008_60)] p-10 text-white lg:flex">
        <Logo height={22} onDark />
        <StackedBoxes className="mx-auto max-w-md text-white/25 [--box:oklch(0.235_0.008_60)]" />
        <p className="max-w-md text-xl leading-snug font-medium tracking-tight text-balance text-white/90">
          {t("public.subtitle")}
        </p>
      </aside>
    </main>
  );
}
