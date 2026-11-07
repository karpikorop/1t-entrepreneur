import { Box } from "@mantine/core";
import NextImage from "next/image";
import { useTranslations } from "next-intl";

const WORDMARK_RATIO = 1419 / 200;

interface LogoProps {
  height?: number;
  /** Shows only the square mark on small screens. */
  markOnMobile?: boolean;
}

export function Logo({ height = 20, markOnMobile = false }: LogoProps) {
  const t = useTranslations("app");
  const alt = t("name");
  const width = Math.round(height * WORDMARK_RATIO);
  const wordmarkFrom = markOnMobile ? "sm" : undefined;

  return (
    <>
      {markOnMobile && (
        <Box
          component={NextImage}
          src="/brand/logo-mark.svg"
          alt={alt}
          width={height}
          height={height}
          hiddenFrom="sm"
        />
      )}
      <Box
        component={NextImage}
        src="/brand/logo-wordmark-light.svg"
        alt={alt}
        width={width}
        height={height}
        visibleFrom={wordmarkFrom}
        darkHidden
      />
      <Box
        component={NextImage}
        src="/brand/logo-wordmark-dark.svg"
        alt={alt}
        width={width}
        height={height}
        visibleFrom={wordmarkFrom}
        lightHidden
      />
    </>
  );
}
