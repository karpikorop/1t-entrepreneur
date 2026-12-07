"use client";

import {
  ActionIcon,
  AppShell,
  Burger,
  Button,
  Divider,
  Group,
  NavLink,
  rem,
  ScrollArea,
  Text,
  Tooltip,
  useMantineTheme,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { SIDEBAR_COOKIE } from "@/lib/sidebar";
import classes from "./AppFrame.module.css";
import { ColorSchemeToggle } from "./ColorSchemeToggle";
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
  defaultCollapsed: boolean;
  headerActions?: ReactNode;
  children: ReactNode;
}

const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function AppFrame({
  title,
  userName,
  sections,
  footerItems = [],
  defaultCollapsed,
  headerActions,
  children,
}: AppFrameProps) {
  const t = useTranslations();
  const { layout } = useMantineTheme().other;
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpened, { toggle: toggleMobile, close: closeMobile }] = useDisclosure();
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "1" : "0"}; path=/; max-age=${COOKIE_MAX_AGE}; samesite=lax`;
  };

  const signOut = async () => {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  };

  const renderItem = (item: NavItem) => (
    <Tooltip key={item.href} label={item.label} position="right" disabled={!collapsed}>
      <NavLink
        component={Link}
        href={item.href}
        label={item.label}
        leftSection={item.icon}
        active={pathname === item.href || (!item.exact && pathname.startsWith(`${item.activeBelow ?? item.href}/`))}
        onClick={closeMobile}
        mod={{ collapsed }}
        className={classes.item}
      />
    </Tooltip>
  );

  const collapseLabel = collapsed ? t("frame.expand") : t("frame.collapse");

  return (
    <AppShell
      header={{ height: layout.headerHeight }}
      className={classes.shell}
      style={{ "--app-navbar-collapsed-width": rem(layout.navbarCollapsedWidth) }}
      mod={{ "navbar-collapsed": collapsed, "mobile-opened": mobileOpened }}
      navbar={{
        width: layout.navbarWidth,
        breakpoint: "sm",
        collapsed: { mobile: !mobileOpened },
      }}
      padding="lg"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group gap="sm">
            <Burger opened={mobileOpened} onClick={toggleMobile} hiddenFrom="sm" size="sm" />
            <Tooltip label={collapseLabel}>
              <ActionIcon
                variant="subtle"
                color="gray"
                size="md"
                visibleFrom="sm"
                onClick={toggleCollapsed}
                aria-label={collapseLabel}
              >
                {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
              </ActionIcon>
            </Tooltip>
            <Logo markOnMobile />
            <Divider orientation="vertical" my="md" visibleFrom="sm" />
            <Text fw={600} visibleFrom="sm">
              {title}
            </Text>
          </Group>
          <Group gap="sm">
            {headerActions}
            <ColorSchemeToggle visibleFrom="sm" />
            <Text size="sm" c="dimmed">
              {userName}
            </Text>
            <Button variant="subtle" size="xs" onClick={signOut}>
              {t("auth.signOut")}
            </Button>
          </Group>
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="sm">
        <AppShell.Section grow component={ScrollArea} scrollbars="y">
          {sections.map((section, index) => (
            <div key={section.label ?? index} className={classes.section}>
              {section.label && (
                <Text className={classes.sectionLabel} mod={{ collapsed }}>
                  {section.label}
                </Text>
              )}
              {index > 0 && <Divider className={classes.sectionDivider} mod={{ collapsed }} />}
              {section.items.map(renderItem)}
            </div>
          ))}
        </AppShell.Section>
        {footerItems.length > 0 && <AppShell.Section>{footerItems.map(renderItem)}</AppShell.Section>}
      </AppShell.Navbar>
      <AppShell.Main>{children}</AppShell.Main>
    </AppShell>
  );
}
