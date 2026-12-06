"use client";

import {
  CloseButton,
  FocusTrap,
  Group,
  Modal,
  NavLink,
  Scroller,
  Tabs,
  Text,
  Title,
  useMantineTheme,
} from "@mantine/core";
import { useMediaQuery, useWindowEvent } from "@mantine/hooks";
import { Building2, Calculator, FileText, Lock, Sun, User, Users } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { createContext, type ReactNode, type Ref, useContext, useRef } from "react";
import {
  findSettingsSection,
  settingsGroups,
  settingsPath,
  type SettingsSectionKey,
  visibleSettingsSections,
} from "@/lib/settings-sections";
import classes from "./Settings.module.css";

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

interface SettingsFrameProps {
  isOwner: boolean;
  open: OpenSection;
  onClose: () => void;
  ref?: Ref<HTMLDivElement>;
  children: ReactNode;
}

function SettingsFrame({ isOwner, open, onClose, ref, children }: SettingsFrameProps) {
  const t = useTranslations("cabinet.settings");
  const pathname = usePathname();
  const active = findSettingsSection(pathname.split("/").pop() ?? "")?.key ?? "profile";
  const sections = visibleSettingsSections(isOwner);

  return (
    <OpenSectionContext value={open}>
      <div ref={ref} className={classes.frame}>
        <FocusTrap.InitialFocus />
        <nav className={classes.sidebar}>
          <Title order={3} className={classes.sidebarTitle}>
            {t("title")}
          </Title>
          {settingsGroups.map((group) => {
            const items = sections.filter((section) => section.group === group);
            if (items.length === 0) {
              return null;
            }
            return (
              <div key={group}>
                <Text className={classes.groupLabel}>{t(`groups.${group}`)}</Text>
                {items.map(({ key }) => (
                  <NavLink
                    key={key}
                    component="button"
                    label={t(`nav.${key}`)}
                    leftSection={icons[key]}
                    active={key === active}
                    onClick={() => open(key)}
                  />
                ))}
              </div>
            );
          })}
        </nav>

        <div className={classes.content}>
          <Group justify="space-between" wrap="nowrap" className={classes.header}>
            <Title order={2} hiddenFrom="sm">
              {t("title")}
            </Title>
            <Title order={2} visibleFrom="sm">
              {t(`nav.${active}`)}
            </Title>
            <CloseButton onClick={onClose} aria-label={t("close")} />
          </Group>

          <Tabs
            value={active}
            onChange={(key) => {
              const section = findSettingsSection(key ?? "");
              if (section) {
                open(section.key);
              }
            }}
            hiddenFrom="sm"
          >
            <Scroller
              startControlProps={{ "aria-label": t("scrollBack") }}
              endControlProps={{ "aria-label": t("scrollForward") }}
            >
              <Tabs.List className={classes.tabsList}>
                {sections.map(({ key }) => (
                  <Tabs.Tab key={key} value={key}>
                    {t(`nav.${key}`)}
                  </Tabs.Tab>
                ))}
              </Tabs.List>
            </Scroller>
          </Tabs>

          <div className={classes.body}>{children}</div>
        </div>
      </div>
    </OpenSectionContext>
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
  const theme = useMantineTheme();
  const isMobile = useMediaQuery(`(max-width: ${theme.breakpoints.sm})`);

  const close = () => (standalone ? router.push("/app") : router.back());
  const open: OpenSection = (key) =>
    standalone ? window.location.assign(settingsPath(key)) : router.replace(settingsPath(key));

  const frame = useRef<HTMLDivElement>(null);
  /**
   * Escape closes this window only when the focus is in it or on an element around it, such as the page body.
   * A window opened from a section has its own Escape, and an open dropdown marks its input to keep the key.
   */
  useWindowEvent(
    "keydown",
    (event) => {
      const { target } = event;
      if (event.key !== "Escape" || event.isComposing || !(target instanceof Element)) {
        return;
      }
      if (target.getAttribute("data-mantine-stop-propagation") === "true") {
        return;
      }
      if (frame.current && (frame.current.contains(target) || target.contains(frame.current))) {
        close();
      }
    },
    { capture: true },
  );

  return (
    <Modal
      opened
      onClose={close}
      size={960}
      padding={0}
      withCloseButton={false}
      /** In place, so the server renders the section inside the window too. */
      withinPortal={false}
      /** Escape belongs to a window opened from a section: here it would close both windows. */
      closeOnEscape={false}
      /** Below the default layer of windows, so a window opened from a section shows over this one. */
      zIndex={150}
      fullScreen={isMobile}
      aria-label={t("title")}
      classNames={{ inner: classes.modalInner, body: classes.modalBody }}
    >
      <SettingsFrame ref={frame} isOwner={isOwner} open={open} onClose={close}>
        {children}
      </SettingsFrame>
    </Modal>
  );
}
