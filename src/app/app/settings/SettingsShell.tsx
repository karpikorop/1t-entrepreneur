"use client";

import { Building2, Calculator, FileText, Lock, Sun, User, Users, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Dialog as DialogPrimitive } from "radix-ui";
import { createContext, type ReactNode, useContext, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogOverlay,
  DialogTitle,
  InDialogContext,
  keepOpenForToasts,
} from "@/components/ui/dialog";
import {
  findSettingsSection,
  settingsGroups,
  settingsPath,
  type SettingsSectionKey,
  visibleSettingsSections,
} from "@/lib/settings-sections";
import { cn } from "@/lib/utils";

const icons: Record<SettingsSectionKey, ReactNode> = {
  profile: <User />,
  security: <Lock />,
  appearance: <Sun />,
  company: <Building2 />,
  accounting: <Calculator />,
  defaults: <FileText />,
  users: <Users />,
};

type OpenSection = (key: SettingsSectionKey) => void;

const OpenSectionContext = createContext<OpenSection | null>(null);

/** Opens another settings section in the same place: in the window or on the page. */
export function useOpenSettingsSection(): OpenSection {
  const open = useContext(OpenSectionContext);
  if (!open) {
    throw new Error("useOpenSettingsSection works only inside the settings");
  }
  return open;
}

interface SettingsNavProps {
  isOwner: boolean;
  active: SettingsSectionKey;
}

/** The sections in a column, for wide screens. */
function SettingsSidebar({ isOwner, active }: SettingsNavProps) {
  const t = useTranslations("cabinet.settings");
  const open = useOpenSettingsSection();
  const sections = visibleSettingsSections(isOwner);

  return (
    <nav className="hidden w-60 shrink-0 flex-col overflow-y-auto border-r bg-background p-3 md:flex">
      <p className="px-2.5 pt-2 pb-1 text-lg font-semibold tracking-tight">{t("title")}</p>
      {settingsGroups.map((group) => {
        const items = sections.filter((section) => section.group === group);

        return (
          items.length > 0 && (
            <div key={group} className="flex flex-col gap-0.5">
              <p className="px-2.5 pt-3 pb-1 text-xs font-medium text-muted-foreground/80">{t(`groups.${group}`)}</p>
              {items.map(({ key }) => (
                <button
                  key={key}
                  type="button"
                  aria-current={key === active ? "page" : undefined}
                  onClick={() => open(key)}
                  className={cn(
                    "flex h-8.5 items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-medium text-muted-foreground transition-colors outline-none hover:bg-foreground/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 [&_svg]:size-4.5",
                    key === active &&
                      "bg-card text-foreground shadow-xs hover:bg-card dark:bg-white/8 dark:hover:bg-white/8 [&_svg]:text-brand",
                  )}
                >
                  {icons[key]}
                  {t(`nav.${key}`)}
                </button>
              ))}
            </div>
          )
        );
      })}
    </nav>
  );
}

/** The sections in a row that scrolls sideways, for phones. */
function SettingsTabs({ isOwner, active }: SettingsNavProps) {
  const t = useTranslations("cabinet.settings");
  const open = useOpenSettingsSection();
  const activeTab = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    void activeTab.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [active]);

  return (
    <nav className="scrollbar-none flex shrink-0 gap-1.5 overflow-x-auto border-b px-4 pb-3 md:hidden">
      {visibleSettingsSections(isOwner).map(({ key }) => (
        <button
          key={key}
          ref={key === active ? activeTab : undefined}
          type="button"
          aria-current={key === active ? "page" : undefined}
          onClick={() => open(key)}
          className="h-9 shrink-0 rounded-full border px-3.5 text-[0.8125rem] font-medium text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50 aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
        >
          {t(`nav.${key}`)}
        </button>
      ))}
    </nav>
  );
}

interface SettingsModalProps {
  isOwner: boolean;
  /**
   * The window is the page itself, after a reload or a direct link. It has no page below to go back to,
   * and a soft navigation from it would open a second window over it.
   */
  standalone?: boolean;
  children: ReactNode;
}

/** The settings as a window over the page the user came from. */
export function SettingsModal({ isOwner, standalone = false, children }: SettingsModalProps) {
  const t = useTranslations("cabinet.settings");
  const router = useRouter();
  const pathname = usePathname();
  const windowRef = useRef<HTMLDivElement>(null);
  const active = findSettingsSection(pathname.split("/").pop() ?? "")?.key ?? "profile";

  const close = () => (standalone ? router.push("/app") : router.back());
  const open: OpenSection = (key) =>
    standalone ? window.location.assign(settingsPath(key)) : router.replace(settingsPath(key));

  return (
    /* Not in a portal, so the server renders the section inside the window too. */
    <Dialog open onOpenChange={(next) => !next && close()}>
      <DialogOverlay className="z-40" />
      <DialogPrimitive.Content
        ref={windowRef}
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          windowRef.current?.focus();
        }}
        onInteractOutside={keepOpenForToasts}
        className="fixed inset-0 z-40 flex overflow-hidden bg-popover text-popover-foreground outline-none md:inset-auto md:top-1/2 md:left-1/2 md:h-[min(42rem,calc(100dvh-6rem))] md:w-[min(62rem,calc(100vw-4rem))] md:-translate-x-1/2 md:-translate-y-1/2 md:animate-in md:rounded-2xl md:border md:shadow-2xl md:duration-200 md:fade-in-0 md:zoom-in-97 print:hidden"
      >
        <InDialogContext value={true}>
          <OpenSectionContext value={open}>
            <SettingsSidebar isOwner={isOwner} active={active} />

            <div className="flex min-w-0 flex-1 flex-col">
              <header className="flex shrink-0 items-center justify-between gap-3 px-4 pt-[calc(0.625rem+env(safe-area-inset-top))] pb-2.5 md:px-8 md:pt-6 md:pb-4">
                <DialogTitle className="text-xl font-semibold tracking-tight">
                  <span className="md:hidden">{t("title")}</span>
                  <span className="max-md:hidden">{t(`nav.${active}`)}</span>
                </DialogTitle>
                <DialogClose asChild>
                  <Button variant="ghost" size="icon" aria-label={t("close")} className="-mr-2">
                    <X />
                  </Button>
                </DialogClose>
              </header>

              <SettingsTabs isOwner={isOwner} active={active} />

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pb-[calc(2rem+env(safe-area-inset-bottom))] md:px-8 md:pt-1 md:pb-8">
                {children}
              </div>
            </div>
          </OpenSectionContext>
        </InDialogContext>
      </DialogPrimitive.Content>
    </Dialog>
  );
}
