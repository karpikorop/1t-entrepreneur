"use client";

import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { FieldDescription, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";

const themes = [
  { value: "light", label: "light" },
  { value: "dark", label: "dark" },
  { value: "system", label: "auto" },
] as const;

type ThemeValue = (typeof themes)[number]["value"];

/** A drawing of the app in light or in dark colors. */
function ThemePreview({ dark, className }: { dark: boolean; className?: string }) {
  return (
    <span className={cn("absolute inset-0 flex gap-1.5 bg-background p-1.5", dark ? "dark" : "light", className)}>
      <span className="flex w-1/4 flex-col gap-1 pt-1">
        <span className="h-1 w-full rounded-full bg-brand" />
        <span className="h-1 w-3/4 rounded-full bg-muted-foreground/40" />
        <span className="h-1 w-3/4 rounded-full bg-muted-foreground/40" />
      </span>
      <span className="flex flex-1 flex-col gap-1.5 rounded-sm border bg-card p-1.5">
        <span className="h-1.5 w-1/2 rounded-full bg-foreground/80" />
        <span className="h-1 w-full rounded-full bg-muted-foreground/30" />
        <span className="h-1 w-full rounded-full bg-muted-foreground/30" />
      </span>
    </span>
  );
}

const subscribeToNothing = () => () => undefined;

export function AppearanceSettings() {
  const t = useTranslations("cabinet.settings.theme");
  const { theme, setTheme } = useTheme();
  /** The server does not know the saved theme, so no theme is marked until the page is in the browser. */
  const isInBrowser = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );

  const renderPreview = (value: ThemeValue) => {
    if (value !== "system") {
      return <ThemePreview dark={value === "dark"} />;
    }
    return (
      <>
        <ThemePreview dark={false} />
        <ThemePreview dark className="[clip-path:polygon(100%_0,100%_100%,0_100%)]" />
      </>
    );
  };

  return (
    <FieldSet>
      <FieldLegend variant="label" className="mb-0.5">
        {t("label")}
      </FieldLegend>
      <FieldDescription>{t("hint")}</FieldDescription>
      <RadioGroup value={isInBrowser ? theme : null} onValueChange={setTheme} className="max-w-xl grid-cols-3">
        {themes.map(({ value, label }) => (
          <FieldLabel key={value} className="group w-auto cursor-pointer flex-col items-stretch gap-2">
            <span className="relative aspect-3/2 w-full overflow-hidden rounded-xl border transition-shadow group-hover:border-input group-has-data-checked:border-brand group-has-data-checked:ring-1 group-has-data-checked:ring-brand">
              {renderPreview(value)}
            </span>
            <span className="flex items-center gap-2">
              <RadioGroupItem value={value} />
              {t(label)}
            </span>
          </FieldLabel>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}
