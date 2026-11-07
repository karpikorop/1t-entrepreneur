import {
  AppShell,
  Badge,
  Card,
  createTheme,
  Fieldset,
  InputWrapper,
  type MantineRadius,
  Modal,
  NavLink,
  Paper,
  rem,
  Tooltip,
} from "@mantine/core";
import classes from "./theme.module.css";

interface LayoutSizes {
  headerHeight: number;
  navbarWidth: number;
  navbarCollapsedWidth: number;
}

declare module "@mantine/core" {
  export interface MantineThemeOther {
    /** Radius of large surfaces: cards and modals. */
    surfaceRadius: MantineRadius;
    layout: LayoutSizes;
  }
}

const fontFamily = "var(--font-inter), system-ui, sans-serif";
const surfaceRadius: MantineRadius = "lg";

export const theme = createTheme({
  primaryColor: "blue",
  primaryShade: { light: 5, dark: 7 },
  defaultRadius: "md",
  radius: { xs: rem(4), sm: rem(6), md: rem(8), lg: rem(12), xl: rem(16) },
  fontFamily,
  fontWeights: { regular: "400", medium: "500", bold: "600" },
  headings: {
    fontFamily,
    fontWeight: "600",
    sizes: {
      h1: { fontSize: rem(28), lineHeight: "1.3" },
      h2: { fontSize: rem(22), lineHeight: "1.35" },
      h3: { fontSize: rem(18), lineHeight: "1.4" },
      h4: { fontSize: rem(16), lineHeight: "1.45" },
    },
  },
  cursorType: "pointer",
  other: {
    surfaceRadius,
    layout: { headerHeight: 56, navbarWidth: 240, navbarCollapsedWidth: 64 },
  },
  components: {
    AppShell: AppShell.extend({
      classNames: { header: classes.appShellHeader, navbar: classes.appShellNavbar, main: classes.appShellMain },
    }),
    Badge: Badge.extend({ classNames: { root: classes.badge } }),
    Card: Card.extend({ defaultProps: { radius: surfaceRadius, withBorder: true } }),
    Fieldset: Fieldset.extend({ defaultProps: { radius: surfaceRadius } }),
    InputWrapper: InputWrapper.extend({ classNames: { label: classes.inputLabel } }),
    Modal: Modal.extend({
      defaultProps: { radius: surfaceRadius, centered: true, overlayProps: { backgroundOpacity: 0.4, blur: 2 } },
    }),
    NavLink: NavLink.extend({
      classNames: { root: classes.navLink, section: classes.navLinkSection, label: classes.navLinkLabel },
    }),
    Paper: Paper.extend({ defaultProps: { radius: surfaceRadius, withBorder: true } }),
    Tooltip: Tooltip.extend({ defaultProps: { withArrow: true, openDelay: 300 } }),
  },
});
