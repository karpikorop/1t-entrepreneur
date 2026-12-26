import Image from "next/image";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const WORDMARK_RATIO = 1419 / 200;

interface LogoProps {
  height?: number;
  /** Shows only the square mark. */
  markOnly?: boolean;
  /** The wordmark for a dark background in both themes. */
  onDark?: boolean;
}

export function Logo({ height = 20, markOnly = false, onDark = false }: LogoProps) {
  const t = useTranslations("app");
  const alt = t("name");

  if (markOnly) {
    return <Image src="/brand/logo-mark.svg" alt={alt} width={height} height={height} className="shrink-0" />;
  }

  const width = Math.round(height * WORDMARK_RATIO);

  return (
    <>
      <Image
        src="/brand/logo-wordmark-light.svg"
        alt={alt}
        width={width}
        height={height}
        loading="eager"
        className={cn("shrink-0", onDark ? "hidden" : "dark:hidden")}
      />
      <Image
        src="/brand/logo-wordmark-dark.svg"
        alt={alt}
        width={width}
        height={height}
        loading="eager"
        className={cn("shrink-0", !onDark && "hidden dark:block")}
      />
    </>
  );
}
