"use client";

import { ChevronsUpDown, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Sun, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { Dialog } from "radix-ui";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { overlayClass } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip } from "@/components/ui/tooltip";
import { authClient } from "@/lib/auth-client";
import { SIDEBAR_COOKIE } from "@/lib/sidebar";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";

export interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  /** Active only on its own URL, not on pages below it. */
  exact?: boolean;
  /** Active on every URL below this path, when the link itself leads to one of them. */
  activeBelow?: string;
}

export interface NavSection {
  label?: string;
  items: NavItem[];
}

interface AppFrameProps {
  title: string;
  userName: string;
  sections: NavSection[];
  footerItems?: NavItem[];
  /** The pages of the bar at the bottom of a phone screen. The other pages are in the menu next to them. */
  tabs: NavItem[];
  defaultCollapsed: boolean;
  headerActions?: ReactNode;
  children: ReactNode;
}

const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

const isActive = (item: NavItem, pathname: string): boolean =>
  pathname === item.href || (!item.exact && pathname.startsWith(`${item.activeBelow ?? item.href}/`));

function getInitials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toLocaleUpperCase("uk");
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-semibold text-primary-foreground">
      {getInitials(name)}
    </span>
  );
}

function NavLink({
  item,
  collapsed = false,
  onNavigate,
}: {
  item: NavItem;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const active = isActive(item, usePathname());

  return (
    <Tooltip label={item.label} side="right" disabled={!collapsed}>
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        aria-label={collapsed ? item.label : undefined}
        onClick={onNavigate}
        className={cn(
          "relative flex h-11 items-center gap-3 rounded-lg px-3 text-[0.9375rem] font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:bg-foreground/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 md:h-8.5 md:gap-2.5 md:px-2.5 md:text-sm [&_svg]:size-5 [&_svg]:shrink-0 md:[&_svg]:size-4.5",
          active &&
            "bg-card text-foreground shadow-xs hover:bg-card dark:bg-white/8 dark:hover:bg-white/8 [&_svg]:text-brand",
          collapsed && "justify-center md:px-0",
        )}
      >
        {item.icon}
        {!collapsed && <span className="truncate">{item.label}</span>}
      </Link>
    </Tooltip>
  );
}

interface NavListProps {
  sections: NavSection[];
  collapsed?: boolean;
  onNavigate?: () => void;
}

function NavList({ sections, collapsed = false, onNavigate }: NavListProps) {
  return sections.map((section, index) => (
    <div key={section.label ?? index} className="flex flex-col gap-0.5">
      {section.label && !collapsed && (
        <p className="px-3 pt-4 pb-1 text-xs font-medium text-muted-foreground/80 md:px-2.5">{section.label}</p>
      )}
      {index > 0 && collapsed && <div className="mx-2 my-2 h-px bg-border" />}
      {section.items.map((item) => (
        <NavLink key={item.href} item={item} collapsed={collapsed} onNavigate={onNavigate} />
      ))}
    </div>
  ));
}

interface UserMenuProps {
  title: string;
  userName: string;
  /** The button shows only the initials. */
  compact: boolean;
}

function UserMenu({ title, userName, compact }: UserMenuProps) {
  const t = useTranslations();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();

  const signOut = async () => {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("frame.account")}
        className={cn(
          "flex min-w-0 items-center gap-2.5 rounded-xl text-left transition-colors outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=open]:bg-foreground/5",
          compact ? "p-1" : "w-full p-1.5 pr-2",
        )}
      >
        <Avatar name={userName} />
        {!compact && (
          <>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[0.8125rem] font-medium">{userName}</span>
              <span className="block truncate text-xs text-muted-foreground">{title}</span>
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={compact ? "end" : "start"} className="min-w-56">
        <DropdownMenuLabel className="space-y-0.5">
          <span className="block text-sm text-foreground">{userName}</span>
          <span className="block font-normal">{title}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
          <Moon className="dark:hidden" />
          <Sun className="hidden dark:block" />
          {t("frame.toggleTheme")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void signOut()}>
          <LogOut />
          {t("auth.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MobileMenu({ title, sections }: { title: string; sections: NavSection[] }) {
  const t = useTranslations("frame");
  const [open, setOpen] = useState(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="flex flex-1 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium text-muted-foreground outline-none [&_svg]:size-5.5">
        <Menu />
        {t("menu")}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={overlayClass} />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="fixed inset-y-0 right-0 z-50 flex w-[min(20rem,86vw)] flex-col border-l bg-background shadow-2xl duration-200 outline-none data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:animate-in data-[state=open]:slide-in-from-right"
        >
          <header className="flex items-center justify-between gap-3 px-5 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-1">
            <Dialog.Title className="truncate text-base font-semibold tracking-tight">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t("close")} className="-mr-2">
                <X />
              </Button>
            </Dialog.Close>
          </header>
          <nav className="flex-1 overflow-y-auto overscroll-contain p-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <NavList sections={sections} onNavigate={() => setOpen(false)} />
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The menu around every page: a sidebar on wide screens, a bar at the bottom on phones. */
export function AppFrame({
  title,
  userName,
  sections,
  footerItems = [],
  tabs,
  defaultCollapsed,
  headerActions,
  children,
}: AppFrameProps) {
  const t = useTranslations("frame");
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "1" : "0"}; path=/; max-age=${COOKIE_MAX_AGE}; samesite=lax`;
  };

  const collapseLabel = t(collapsed ? "expand" : "collapse");

  return (
    <div className="flex min-h-dvh flex-col md:flex-row print:block">
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col transition-[width] duration-200 ease-out md:flex print:hidden",
          collapsed ? "w-16" : "w-60",
        )}
      >
        <div className={cn("flex h-15 items-center px-3", collapsed ? "justify-center" : "justify-between pl-5")}>
          {!collapsed && <Logo height={19} />}
          <Tooltip label={collapseLabel} side="right">
            <Button variant="ghost" size="icon-sm" onClick={toggleCollapsed} aria-label={collapseLabel}>
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </Button>
          </Tooltip>
        </div>
        <nav className="scrollbar-none flex-1 overflow-y-auto px-3 pb-3">
          <NavList sections={sections} collapsed={collapsed} />
        </nav>
        <div className="flex flex-col gap-1.5 px-3 pt-1 pb-3">
          {headerActions && <div className={cn("flex", collapsed && "justify-center")}>{headerActions}</div>}
          {footerItems.map((item) => (
            <NavLink key={item.href} item={item} collapsed={collapsed} />
          ))}
          <UserMenu title={title} userName={userName} compact={collapsed} />
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-card/85 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-lg md:hidden print:hidden">
        <div className="flex h-14 min-w-0 flex-1 items-center gap-2.5">
          <Logo markOnly height={26} />
          <span className="truncate font-semibold tracking-tight">{title}</span>
        </div>
        {headerActions}
        <UserMenu title={title} userName={userName} compact />
      </header>

      <main className="flex min-w-0 flex-1 flex-col md:py-2 md:pr-2 print:p-0">
        <div className="flex-1 bg-card p-4 pb-[calc(var(--tabbar-height)+1rem)] md:overflow-clip md:rounded-2xl md:border md:p-6 md:shadow-(--shadow-panel) print:border-0 print:bg-white print:p-0 print:shadow-none">
          {children}
        </div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex h-(--tabbar-height) border-t bg-card/90 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden print:hidden">
        {tabs.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(item, pathname) ? "page" : undefined}
            className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium text-muted-foreground transition-colors outline-none aria-[current=page]:text-foreground [&_svg]:size-5.5 aria-[current=page]:[&_svg]:text-brand"
          >
            {item.icon}
            <span className="max-w-full truncate px-0.5">{item.label}</span>
          </Link>
        ))}
        <MobileMenu title={title} sections={[...sections, { items: footerItems }]} />
      </nav>
    </div>
  );
}
